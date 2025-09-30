import os
import uvicorn
from fastapi import FastAPI
from rag_utils import RAGSystem, create_api_endpoints
from processors import send_processor, receive_processor

app = FastAPI()

# Create RAG systems for both modes
send_rag = RAGSystem(
    'rag_system_send', 
    'data/Send',
    send_processor.intelligent_chunking,
    send_processor.create_weighted_embeddings
)

receive_rag = RAGSystem(
    'rag_system_receive', 
    'data/Receive',
    receive_processor.intelligent_chunking,
    receive_processor.create_weighted_embeddings
)

# Create API endpoints with different route prefixes and modes
create_api_endpoints(app, send_rag, route_prefix="/send", mode="send")
create_api_endpoints(app, receive_rag, route_prefix="/receive", mode="receive")

if __name__ == "__main__":
    port = int(os.getenv('API_PORT', 8000))
    host = os.getenv('API_HOST', '0.0.0.0')
    uvicorn.run(app, host=host, port=port) 