<script setup>
defineProps({message:String,error:String,saved:Boolean})
</script>
<template>
 <p v-if="error" class="participant-activity-error" role="alert">{{error}}</p>
 <div v-if="message" class="participant-activity-notice" :class="{'is-saved':saved}" role="status">
  <span v-if="saved" class="participant-notice-check" aria-hidden="true">✓</span>
  <div><p v-if="saved" class="participant-notice-title">Activity saved</p><p>{{message}}</p><small v-if="saved">You can take a break or choose another activity whenever you like.</small></div>
 </div>
</template>
