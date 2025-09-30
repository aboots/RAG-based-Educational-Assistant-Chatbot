from rag_utils import model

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
        
        weighted_embedding = 0.2 * country_embedding + 0.4 * title_embedding + 0.4 * text_embedding
        weighted_embeddings.append(weighted_embedding)
    
    return weighted_embeddings 