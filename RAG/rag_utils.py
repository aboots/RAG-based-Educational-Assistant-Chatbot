import os
os.environ["TOKENIZERS_PARALLELISM"] = "false"


import numpy as np
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
from pymongo import MongoClient
from fastapi import HTTPException, Header, FastAPI, Depends
from pydantic import BaseModel
from typing import List, Optional, Union, Tuple
from dotenv import load_dotenv
from query_expansion import openai_req_generator

# Load environment variables
load_dotenv()

model = SentenceTransformer('sentence-transformers/LaBSE')
# model = SentenceTransformer('sentence-transformers/all-MiniLM-L6-v2')

# Pydantic models
class Query(BaseModel):
    query: str
    reload: Optional[bool] = False
    memory: str

class ChunkResponse(BaseModel):
    country: str
    title: str 
    text: str
    similarity: float

async def verify_token(x_token: Union[str, None] = Header(default=None)):
    if not x_token or x_token != os.getenv('API_TOKEN'):
        raise HTTPException(status_code=401, detail="Invalid or missing API token")
    return x_token

def load_documents(directory: str) -> List[str]:
    documents = []
    for filename in os.listdir(directory):
        if filename.endswith('.txt'):
            file_path = os.path.join(directory, filename)
            with open(file_path, 'r', encoding='utf-8') as file:
                documents.append(file.read())
    return documents

def retrieve_relevant_chunks(query, chunks, embeddings, low_k=8, top_k=12, high_threshold=0.5, low_threshold=0.3):
    query_embedding = model.encode([query])[0]
    similarities = cosine_similarity([query_embedding], embeddings)[0]

    high_similarity_indices = np.where(similarities >= high_threshold)[0]

    if len(high_similarity_indices) >= top_k:
        return [(chunks[i], float(similarities[i])) for i in high_similarity_indices]
    
    remaining = top_k - len(high_similarity_indices)
    low_needs = min(low_k, remaining)

    above_low_threshold_indices = np.where((similarities >= low_threshold) & (similarities < high_threshold))[0]
    if len(above_low_threshold_indices) == 0:
        return [(chunks[i], float(similarities[i])) for i in high_similarity_indices]
    
    top_indices = above_low_threshold_indices[np.argsort(similarities[above_low_threshold_indices])[-low_needs:][::-1]]
    top_indices = np.concatenate([high_similarity_indices, top_indices])
    top_indices = top_indices[np.argsort(similarities[top_indices])[::-1]]

    return [(chunks[i], float(similarities[i])) for i in top_indices]

class RAGSystem:
    def __init__(self, db_name: str, data_dir: str, intelligent_chunking_func, create_weighted_embeddings_func):
        self.client = MongoClient(os.getenv('MONGODB_URI'))
        self.db = self.client[db_name]
        self.chunks_collection = self.db['chunks']
        self.embeddings_collection = self.db['embeddings']
        self.data_dir = data_dir
        self.intelligent_chunking_func = intelligent_chunking_func
        self.create_weighted_embeddings_func = create_weighted_embeddings_func

    def setup_system(self, reload: bool = False):
        if not reload and self.chunks_collection.count_documents({}) > 0:
            chunks = [tuple(doc['chunk']) for doc in self.chunks_collection.find()]
            embeddings = np.array([doc['embedding'] for doc in self.embeddings_collection.find()])
        else:
            documents = load_documents(self.data_dir)
            chunks = self.intelligent_chunking_func(documents)
            embeddings = self.create_weighted_embeddings_func(chunks)
            
            # Store in MongoDB
            self.chunks_collection.delete_many({})
            self.embeddings_collection.delete_many({})
            
            self.chunks_collection.insert_many([{'chunk': list(chunk)} for chunk in chunks])
            self.embeddings_collection.insert_many([{'embedding': embedding.tolist()} for embedding in embeddings])
        
        return chunks, embeddings

def create_api_endpoints(app: FastAPI, rag_system: RAGSystem, route_prefix: str = "", mode: str = "receive"):
    @app.post(f"{route_prefix}/query", response_model=List[ChunkResponse], dependencies=[Depends(verify_token)])
    async def process_query(query_request: Query, x_token: str = Header()):
        chunks, embeddings = rag_system.setup_system(query_request.reload)
        relevant_chunks = retrieve_relevant_chunks(query_request.query, chunks, embeddings)


        # Query expansion and weighted scoring for receive mode
        with open(f'data/Prompts/expand_query_{mode}.md', 'r') as file:
            system_prompt = file.read()
        
        expanded_query = openai_req_generator(system_prompt.replace("{{memory}}", query_request.memory), query_request.query)
        expanded_queries = expanded_query.split('\n')
        expanded_queries = [q.strip() for q in expanded_queries if q.strip()]
        print('expanded_queries:\n', '\n'.join(expanded_queries))

        # Parse queries and their importance scores
        query_scores = []
        for exp_query in expanded_queries:
            if '|' in exp_query:
                query, score = exp_query.split('|')
                query_scores.append((query.strip(), int(score)))
        
        # Collect relevant chunks for each expanded query with weighted scores
        chunk_scores = {}
        for query, importance_score in query_scores:
            expanded_chunks = retrieve_relevant_chunks(query, chunks, embeddings)
            for chunk, similarity in expanded_chunks:
                weighted_score = similarity * importance_score
                if chunk not in chunk_scores:
                    chunk_scores[chunk] = weighted_score
                else:
                    chunk_scores[chunk] += weighted_score

        # Add original query results with default importance of 5
        for chunk, similarity in relevant_chunks:
            weighted_score = similarity * 5
            if chunk not in chunk_scores:
                chunk_scores[chunk] = weighted_score
            else:
                chunk_scores[chunk] += weighted_score

        # Create final list of chunks with their weighted scores
        weighted_chunks = [(chunk, score) for chunk, score in chunk_scores.items()]
        relevant_chunks = sorted(weighted_chunks, key=lambda x: x[1], reverse=True)[:min(10, len(weighted_chunks))]

        # Write debug info about chunks and their similarity scores
        with open('debug_similarity_scores.txt', 'w', encoding='utf-8') as f:
            f.write("Sorted chunks by similarity score:\n")
            f.write("="*80 + "\n")
            for i, (chunk, similarity) in enumerate(relevant_chunks, 1):
                f.write(f"\nChunk #{i}\n")
                f.write(f"Similarity Score: {similarity:.4f}\n")
                f.write(f"Country: {chunk[0]}\n")
                f.write(f"Title: {chunk[1]}\n") 
                f.write(f"Text:\n{chunk[2]}\n")
                f.write("-"*80 + "\n")

        return [
            ChunkResponse(
                country=chunk[0],
                title=chunk[1],
                text=chunk[2],
                similarity=similarity
            )
            for chunk, similarity in relevant_chunks
        ]

    @app.get(f"{route_prefix}/health", dependencies=[Depends(verify_token)])
    async def health_check(x_token: str = Header()):
        return {"status": "healthy"}

    @app.post(f"{route_prefix}/reload", dependencies=[Depends(verify_token)])
    async def reload_documents(x_token: str = Header()):
        try:
            chunks, _ = rag_system.setup_system(reload=True)
            return {
                "status": "success",
                "message": f"Successfully reloaded {len(chunks)} chunks"
            }
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error reloading documents: {str(e)}") 