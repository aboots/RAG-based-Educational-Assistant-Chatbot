<template>
  <div class="chat-interface" :dir="textDirection">
    <div class="chat-messages" ref="messageContainer">
      <div v-if="messages.length === 0" class="message bot">
        <div class="message-content">{{ translations.greeting }}</div>
      </div>
      <div v-for="(message, index) in messages" :key="index" 
           :class="['message', message.type, messageAlignment(message.type)]">
        <div class="message-content" v-html="formatMessage(message.text)"></div>
      </div>
    </div>
    
    <div class="chat-input">
      <input 
        v-model="userInput" 
        @keyup.enter="sendMessage"
        :placeholder="translations.placeholder"
        :disabled="isLoading"
      >
      <button @click="sendMessage" :disabled="isLoading">
        <span v-if="isLoading" class="loading-spinner"></span>
        {{ isLoading ? translations.sending : translations.send }}
      </button>
      <button class="delete-button" @click="deleteChatHistory" :disabled="isLoading">
        🗑️ {{ translations.delete }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick, computed, inject } from 'vue';
import { marked } from 'marked';

const language = inject('language');
const textDirection = inject('textDirection');
const translations = inject('translations');

const userInput = ref('')
const messages = ref([])
const isLoading = ref(false)
const messageContainer = ref(null)
    
// Function to scroll to bottom of chat
const scrollToBottom = () => {
  nextTick(() => {
    if (messageContainer.value) {
      messageContainer.value.scrollTop = messageContainer.value.scrollHeight
    }
  })
}
  
// Function to load chat history
const loadChatHistory = async () => {
  try {
    console.log(import.meta.env.VITE_API_URL)
    const response = await fetch(import.meta.env.VITE_API_URL + '/chatbot/history', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ 
        direction: import.meta.env.VITE_DIRECTION,
        userId: import.meta.env.VITE_USER_ID
      })
    })
    const data = await response.json()
    console.log(data)
    if (data.success && data.history) {
      data.history.forEach(msg => {
        messages.value.push({
          type: msg.role === 'user' ? 'user' : 'bot',
          text: msg.content
        })
      })
      scrollToBottom()
    }
  } catch (error) {
    console.error('Error loading chat history:', error)
    messages.value.push({ 
      type: 'bot', 
      text: translations.loadError 
    })
  }
}
  
// Load chat history when component mounts
onMounted(() => {
  loadChatHistory()
})
  
// Function to send message to API and get response
const sendMessage = async () => {
  if (!userInput.value.trim() || isLoading.value) return
  
  // Add user message to chat
  messages.value.push({ type: 'user', text: userInput.value })
  const userMessage = userInput.value
  userInput.value = ''
  scrollToBottom()
  
  // Set loading state
  isLoading.value = true
  
  try {
    const response = await fetch(import.meta.env.VITE_API_URL + '/chatbot', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ 
        message: userMessage,
        direction: import.meta.env.VITE_DIRECTION,
        userId: import.meta.env.VITE_USER_ID
      }),
    })
  
    const data = await response.json()
    
    // Add bot response to chat
    if (data.success && data.message) {
      messages.value.push({ type: 'bot', text: data.message })
    } else {
      messages.value.push({ type: 'bot', text: translations.noResponse })
    }
  } catch (error) {
    console.error('Error:', error)
    messages.value.push({ type: 'bot', text: translations.error })
  } finally {
    isLoading.value = false
    scrollToBottom()
  }
}
  
// Function to format message with markdown and line breaks
const formatMessage = (text) => {
  // Replace \n with actual line breaks first
  const textWithBreaks = text.replace(/\\n/g, '\n');
  // Convert markdown to HTML
  return marked(textWithBreaks);
}
  
// Add delete chat history function
const deleteChatHistory = async () => {
  if (isLoading.value) return
  
  isLoading.value = true
  try {
    const response = await fetch(import.meta.env.VITE_API_URL + '/chatbot', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ 
        direction: import.meta.env.VITE_DIRECTION,
        userId: import.meta.env.VITE_USER_ID
      })
    })
    const data = await response.json()
    
    if (data.success) {
      messages.value = []
    } else {
      messages.value.push({ type: 'bot', text: translations.deleteError })
    }
  } catch (error) {
    console.error('Error deleting chat history:', error)
    messages.value.push({ type: 'bot', text: translations.deleteError })
  } finally {
    isLoading.value = false
  }
}

// Computed property to determine message alignment
const messageAlignment = (type) => {
  if (textDirection.value === 'ltr') {
    return type === 'user' ? 'align-left' : 'align-right';
  } else {
    return type === 'user' ? 'align-right' : 'align-left';
  }
}
</script>

<style scoped>
.chat-interface {
  width: 90%;
  max-width: 1000px;
  height: 80vh;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  background-color: #dbfcff;  /* Light gray background */
}

.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 0 2%;  /* Reduced side padding */
  margin-bottom: 100px;
  background-color: #dbfcff;  /* Light gray background */
}

.message {
  margin: 4px 0;  /* Reduced from 8px */
  display: flex;
  flex-direction: column;
}

.message-content {
  max-width: 85%;
  margin: 8px 0;  /* Reduced from 25px */
  padding: 16px 20px;
  border-radius: 12px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);  /* Lighter shadow */
  width: fit-content;  /* Make bubbles fit content */
  max-width: 80%;  /* Reduced from 85% */
  word-wrap: break-word;
  line-height: 1.5;
  font-size: 15px;  /* Added for better readability */
}

.align-left {
  align-items: flex-start;
}

.align-left .message-content {
  margin-left: 5%;  /* Add some space from left edge */
}

.align-right {
  align-items: flex-end;
}

.align-right .message-content {
  margin-right: 5%;  /* Add some space from right edge */
}

.user .message-content {
  background-color: #2563eb;
  color: white;
}

.bot .message-content {
  background-color: #ffffff;
  color: #111827;
}

.chat-input {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 20px 20%;  /* Increased padding to make input narrower */
  background-color: rgba(255, 255, 255, 0.95);
  border-top: 1px solid #e5e7eb;
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between; /* Add this to space out elements */
}

input {
  flex: 1;
  height: 44px;  /* Slightly reduced height */
  padding: 8px 16px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  font-size: 15px;
  background-color: #ffffff;
}

button {
  height: 44px;  /* Slightly reduced height */
  padding: 0 20px;
  background-color: #2563eb;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 15px;
  cursor: pointer;
  transition: background-color 0.2s;
}

button:hover {
  background-color: #1d4ed8;
}

/* Add smooth animations */
.message {
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Style markdown content */
.message :deep(p) {
  margin: 0;
  white-space: pre-line;
}

.message :deep(ul), .message :deep(ol) {
  margin: 0;
  padding-right: 20px;
}

.message :deep(code) {
  background: rgba(0, 0, 0, 0.05);
  padding: 2px 4px;
  border-radius: 4px;
}

/* Add new styles */
.chat-header {
  position: relative;
  padding: 15px 0;
  display: flex;
  justify-content: flex-end;
  margin: 0 20px;
}

.divider {
  border: 0;
  height: 2px;
  background-color: #e5e7eb;
  margin: 0 0 15px 0;
  width: 100%;
}

.delete-button {
  background: none;
  color: #ef4444;
  padding: 8px 12px;
  height: auto;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.delete-button:hover {
  background-color: rgba(239, 68, 68, 0.1);
}

.delete-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
