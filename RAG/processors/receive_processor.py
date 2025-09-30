from rag_utils import model

def intelligent_chunking(documents):
    chunks = []
    for doc in documents:
        lines = doc.split('\n')
        current_main_title = None
        current_sub_title = None
        current_text = ""
        
        for line in lines:
            stripped_line = line.strip()
            
            if stripped_line.startswith('##') and not stripped_line.startswith('###'):
                if current_text.strip():
                    title = current_main_title
                    if current_sub_title:
                        title = f"{current_main_title} - {current_sub_title}"
                    chunks.append(("", title if title else "", current_text.strip()))
                
                current_main_title = stripped_line.replace('##', '').strip()
                current_sub_title = None
                current_text = ""
            
            elif stripped_line.startswith('###'):
                if current_text.strip():
                    title = current_main_title
                    if current_sub_title:
                        title = f"{current_main_title} - {current_sub_title}"
                    chunks.append(("", title if title else "", current_text.strip()))
                
                current_sub_title = stripped_line.replace('###', '').strip()
                current_text = ""
            
            else:
                current_text += line + "\n"
        
        if current_text.strip():
            title = current_main_title
            if current_sub_title:
                title = f"{current_main_title} - {current_sub_title}"
            chunks.append(("", title if title else "", current_text.strip()))
    with open('debug_chunks.txt', 'w', encoding='utf-8') as f:
        for i, (country, title, text) in enumerate(chunks, 1):
            f.write(f"\n{'='*80}\n")
            f.write(f"Chunk #{i}\n")
            f.write(f"{'='*80}\n")
            f.write(f"Title: {title}\n") 
            f.write(f"Text:\n{text}\n")
    return chunks

def create_weighted_embeddings(chunks):
    weighted_embeddings = []
    for _, title, text in chunks:
        title_embedding = model.encode([title])[0]
        text_embedding = model.encode([text])[0]
        weighted_embedding = 0.5 * title_embedding + 0.5 * text_embedding
        weighted_embeddings.append(weighted_embedding)
    return weighted_embeddings 