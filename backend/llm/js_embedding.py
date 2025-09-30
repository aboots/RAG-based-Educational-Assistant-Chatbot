import sys
import json
import os
import numpy as np
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
from pymongo import MongoClient
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

model = SentenceTransformer('sentence-transformers/LaBSE')

# Connect to MongoDB using URI from environment variable
client = MongoClient(os.getenv('MONGODB_URI'))
db = client['rag_system'] # Using a dedicated database for RAG system
chunks_collection = db['chunks']
embeddings_collection = db['embeddings']

def load_documents(directory):
    documents = []
    for filename in os.listdir(directory):
        if filename.endswith('.txt'):
            file_path = os.path.join(directory, filename)
            with open(file_path, 'r', encoding='utf-8') as file:
                documents.append(file.read())
    return documents

def intelligent_chunking(documents):
    chunks = []
    for doc in documents:
        lines = doc.split('\n')
        country_name = lines[0].strip()
        current_title = None
        current_text = ""
        
        for line in lines[1:]:
            if line.endswith('##'):
                if current_text.strip():
                    chunks.append((country_name, current_title if current_title else "", current_text.strip()))
                current_title = line.replace('##', '').strip()
                current_text = ""
            else:
                current_text += line + "\n"
        
        if current_text.strip():
            chunks.append((country_name, current_title if current_title else "", current_text.strip()))
    return chunks

def create_weighted_embeddings(chunks):
    weighted_embeddings = []
    for country, title, text in chunks:
        country_embedding = model.encode([country])[0]
        title_embedding = model.encode([title])[0]
        text_embedding = model.encode([text])[0]
        
        weighted_embedding = 0.2 * country_embedding + 0.35 * title_embedding + 0.45 * text_embedding
        weighted_embeddings.append(weighted_embedding)
    
    return np.array(weighted_embeddings)

def setup_rag_system(reload=False):
    directory = 'data/blog_texts'
    
    # Check if data exists in MongoDB and reload flag is False
    if not reload and chunks_collection.count_documents({}) > 0 and embeddings_collection.count_documents({}) > 0:
        chunks = [tuple(doc['chunk']) for doc in chunks_collection.find()]
        embeddings = np.array([doc['embedding'] for doc in embeddings_collection.find()])
    else:
        documents = load_documents(directory)
        chunks = intelligent_chunking(documents)
        embeddings = create_weighted_embeddings(chunks)
        
        # Store in MongoDB
        chunks_collection.delete_many({})  # Clear existing data
        embeddings_collection.delete_many({})
        
        # Insert chunks
        chunks_data = [{'chunk': list(chunk)} for chunk in chunks]
        chunks_collection.insert_many(chunks_data)
        
        # Insert embeddings
        embeddings_data = [{'embedding': embedding.tolist()} for embedding in embeddings]
        embeddings_collection.insert_many(embeddings_data)
    
    return chunks, embeddings

def retrieve_relevant_chunks(query, chunks, embeddings, low_k=4, top_k=6, high_threshold=0.6, low_threshold=0.4):
    query_embedding = model.encode([query])[0]
    similarities = cosine_similarity([query_embedding], embeddings)[0]
    
    # print("Top k similarities:", np.sort(similarities)[-top_k:][::-1])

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

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python js_embedding.py <query> [reload]")
        sys.exit(1)

    query = sys.argv[1]
    reload = len(sys.argv) > 2 and sys.argv[2].lower() == 'reload'

    # print('set up rag system')
    
    chunks, embeddings = setup_rag_system(reload)
    relevant_chunks = retrieve_relevant_chunks(query, chunks, embeddings)
    
    # Format the output as a list of dictionaries
    output = [
        {
            "country": chunk[0],
            "title": chunk[1],
            "text": chunk[2],
            "similarity": similarity
        }
        for chunk, similarity in relevant_chunks
    ]
    
    print(json.dumps(output))

# Sample usage:
# python js_embedding.py "What are the top universities in Germany?"
# python js_embedding.py "What are the top universities in Germany?" reload

# This will output a JSON string containing relevant chunks and their similarities.
# The output can be parsed in the calling JavaScript code.

# Input: A query string as a command-line argument and optional reload flag
# Output: JSON string of relevant chunks and their similarity scores

# Example output structure:
# [
#   [["Germany", "Top Universities", "...text about universities..."], 0.85],
#   [["Germany", "Education System", "...text about education..."], 0.75],
#   ...
# ]
