<template>
  <!-- <div>
    <NuxtRouteAnnouncer />
    <NuxtWelcome />
  </div> -->
  <div class="chat-container" :dir="textDirection">
    <h1>{{ translations.title }}</h1>
    <hr class="divider">
    <ChatInterface/>
  </div>
</template>

<script setup>
import { computed, provide} from 'vue';
import ChatInterface from './components/ChatInterface.vue';

// Load language based on environment variable
const language = import.meta.env.VITE_APP_LANGUAGE || 'en';
const translations = await import(`./locales/${language}.json`);
// Determine text direction based on language
const textDirection = import.meta.env.VITE_APP_DIRECTION || 'ltr';


provide('language', language);
provide('textDirection', textDirection);
provide('translations', translations);

</script>

<style scoped>
.chat-container {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
  background-color: #f7fafa; 
}

h1 {
  text-align: center;
  color: #333;
}

.divider {
  border: 0;
  height: 2px;
  background-color: #e5e7eb;
  margin: 0 0 15px 0;
  width: 100%;
}

</style>
