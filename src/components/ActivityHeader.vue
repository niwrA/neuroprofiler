<script setup>
defineProps({title:{type:String,required:true},active:Boolean})
</script>
<template>
 <header class="page-intro participant-activity-header" :class="{'is-active':active}">
  <p class="eyebrow">{{active?'Activity in progress':'Discover · cognitive activities'}}</p>
  <h1>{{title}}</h1>
  <p v-if="!active"><slot /></p>
 </header>
</template>
