<script setup>
const emit=defineEmits(['assess'])
const startJourney=()=>emit('assess')
</script>
<template>
<section class="about-view">
        <div class="about-hero">
          <p class="eyebrow">The general idea</p>
          <h1>A map,<br><em>not a label.</em></h1>
          <p>Most personality tools ask what kind of person you are. Neuroprofile asks how you tend to think, learn, act and communicate; what gives you energy; and which environments help different parts of you become available.</p>
          <button class="primary large" @click="startJourney">Start guided mapping <span>→</span></button>
        </div>

        <div class="about-thesis">
          <span class="section-kicker">Why this exists</span>
          <div>
            <h2>More detail than a type.<br>More context than a score.</h2>
            <p>Two people can receive the same personality label while differing substantially in focus, communication, sensory sensitivity, preferred group size and recovery needs. Compressing those differences into a category loses useful information.</p>
            <p>Neuroprofile keeps dimensions continuous. A high or low score is not automatically better: it describes a tendency, preference or capability that may be helpful in some circumstances and costly in others.</p>
          </div>
        </div>

        <div class="idea-grid">
          <article><span>01</span><h3>You are not exactly the same everywhere</h3><p>Different parts of you may appear at work, with unfamiliar people, with a best friend, in a relationship, under time pressure or on holiday. This variation is meaningful information, not inconsistency.</p></article>
          <article><span>02</span><h3>Capability is not the same as preference</h3><p>You may be highly capable of leading, socialising or adapting while preferring less of it—or while paying a substantial energy cost afterward.</p></article>
          <article><span>03</span><h3>Current state is not a permanent trait</h3><p>Low Energy, poor sleep or overload can temporarily affect Focus, Starting and Social Capacity. The profile keeps temporary state separate from longer-term tendencies.</p></article>
          <article><span>04</span><h3>Observations support, but do not overrule</h3><p>Optional wearable data can reveal patterns in sleep, movement and physiological activation. It remains separate from your own experience and cannot determine personality, mood or meaning.</p></article>
        </div>

        <div class="four-lenses">
          <div><span class="section-kicker">A more precise context model</span><h2>What you show is only one part of the story.</h2></div>
          <div class="lens-list">
            <article><b>Expression</b><p>What you actually show in a situation.</p></article>
            <article><b>Capacity</b><p>What you can do when it is needed.</p></article>
            <article><b>Preference</b><p>What you would naturally choose.</p></article>
            <article><b>Cost</b><p>How much energy or recovery it requires.</p></article>
          </div>
        </div>

        <div class="uses-section">
          <div class="uses-heading"><span class="section-kicker">What can you do with your results?</span><h2>A map becomes useful when it changes the questions you can ask.</h2><p>The results are designed to support reflection, communication and small experiments—not to deliver a final verdict about who you are.</p></div>
          <div class="uses-list">
            <article><span>01</span><div><h3>Build a personal operating manual</h3><p>Describe the conditions under which you think clearly, communicate effectively, sustain energy and recover.</p></div></article>
            <article><span>02</span><div><h3>Design a better working environment</h3><p>Explore protected focus time, meeting patterns, written instructions, autonomy, structure and recovery without treating a job as inherently suitable or unsuitable.</p></div></article>
            <article><span>03</span><div><h3>Communicate more precisely</h3><p>Replace broad labels with practical descriptions of how you process information, interact and regain energy.</p></div></article>
            <article><span>04</span><div><h3>Understand relationship dynamics</h3><p>Notice how Directness, Sociability, expression and recovery change with familiarity, trust, group size and role.</p></div></article>
            <article><span>05</span><div><h3>Improve learning experiments</h3><p>Compare immersion and variety, external notes and mental memory, overview-first and detail-first approaches, or different distraction levels.</p></div></article>
            <article><span>06</span><div><h3>Recognise hidden energy costs</h3><p>See where visible competence may conceal substantial preparation, filtering, adaptation or recovery.</p></div></article>
            <article><span>07</span><div><h3>Identify supportive environments</h3><p>Examine noise, predictability, interruption, social density, autonomy, urgency and access to quiet recovery.</p></div></article>
            <article><span>08</span><div><h3>Choose skills to develop</h3><p>Select a personally meaningful skill such as Starting, Planning, Expressing, Boundaries or Interruption Recovery—without calling the current level a defect.</p></div></article>
            <article><span>09</span><div><h3>Run small personal experiments</h3><p>Turn observations into short, reversible trials with outcomes you can track. The result remains a hypothesis, not proof of cause.</p></div></article>
            <article><span>10</span><div><h3>Track change over time</h3><p>Distinguish relatively stable patterns from changes associated with sleep, workload, health, relationships, practice or life transitions.</p></div></article>
            <article><span>11</span><div><h3>Prepare for a professional conversation</h3><p>Organise contexts, strategies, energy patterns and questions before speaking with a clinician, therapist, coach or occupational specialist.</p></div></article>
            <article><span>12</span><div><h3>Communicate accommodation needs</h3><p>Share practical needs—such as written instructions or uninterrupted work—without disclosing an entire personal profile.</p></div></article>
            <article><span>13</span><div><h3>Use your result in other tools</h3><p>Export selected, structured JSON for personal applications, alternative visualisations or consented research. Your data stays with you until you choose to share it.</p></div></article>
          </div>
        </div>

        <div class="not-for-section">
          <div><span class="section-kicker">Important boundaries</span><h2>What should the results not be used for?</h2></div>
          <div class="not-for-grid">
            <p>Not to diagnose or exclude a condition</p><p>Not to determine worth or intelligence</p><p>Not to prescribe treatment</p><p>Not for employee selection</p><p>Not to predict relationships or happiness with certainty</p><p>Not to override your own experience</p>
          </div>
        </div>

        <div class="ownership-block">
          <span class="ownership-mark">◎</span>
          <div><span class="section-kicker">Your profile belongs to you</span><h2>Your data stays with you.</h2><p>No account is required. Assessment and scoring happen in your browser, recording is voluntary, and exporting is an explicit action under your control. An exported profile can become identifiable when shared, so you can inspect and reduce it first.</p></div>
        </div>

        <div class="about-ending">
          <p>No questionnaire can capture an entire person. Self-perception is imperfect, contexts change, skills develop and wearables make mistakes.</p>
          <h2>Your profile is not your identity.<br><em>It is a tool for exploring how you work.</em></h2>
          <button class="primary large" @click="startJourney">Start guided mapping <span>→</span></button>
        </div>
      </section>
</template>
