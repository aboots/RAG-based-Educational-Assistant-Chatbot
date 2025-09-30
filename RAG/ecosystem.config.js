module.exports = {
  apps: [{
    name: "rag-api_send",
    script: "./venv/bin/python3", 
    args: "rag_api_send.py",
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production'
    }
  },
    {
      name: "rag_api_receive",
      script: "./venv/bin/python3",
      args: "rag_api_receive.py",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production'
      }
    }]
} 