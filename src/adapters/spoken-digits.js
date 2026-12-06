/** Browser speech adapter. No speech data is recorded or sent by the application.
 * Only voices advertised by the browser as local are selectable.
 */
export function localEnglishVoices(speech){
 return speech?.getVoices?.().filter(v=>v.localService&&/^en(?:-|$)/i.test(v.lang))||[];
}
export function speakDigit({speech,Utterance,voice,digit,signal}){
 return new Promise((resolve,reject)=>{
  if(!speech||!Utterance||!voice?.localService||signal?.aborted)return reject(Error('Local speech unavailable'));
  let settled=false,started=false,timer;
  const finish=(error)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);if(error)reject(error);else resolve()};
  const abort=()=>{finish(Error('Speech cancelled'));speech.cancel()};
  const u=new Utterance(String(digit));u.voice=voice;u.lang=voice.lang;u.rate=1;u.pitch=1;u.volume=1;
  // A completion event alone is not evidence that the renderer started.
  // This cannot establish that the listener actually heard the output.
  u.onstart=()=>{started=true};
  u.onend=()=>finish(started?undefined:Error('Speech did not start'));
  u.onerror=()=>finish(Error('Speech delivery failed'));
  signal?.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>{finish(Error('Speech did not finish'));speech.cancel()},10000);
  try{speech.speak(u)}catch(e){finish(e)}
 });
}
