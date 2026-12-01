import { browser } from '$app/environment';
import defaults from './contactSettings.json';
import { contactContent } from '$lib/content/index.js';

const STORAGE_KEY = 'contact-settings';
const RECOVERY_KEY = 'contact-settings-recovery-before-origin-fix-2026-09-04';
const LEGACY_KEY = /^contact-settings-v\d+$/;
const MOBILE_QUERY = '(max-width: 1024px)';
const clone = value => JSON.parse(JSON.stringify(value));

function browserRecoverySettings() {
 // The recovery copy predates the accidental v23 restore, so use it once when
 // establishing the new shared save. After a successful shared save all of
 // these competing browser keys are removed.
 const recovery=localStorage.getItem(RECOVERY_KEY);
 if(recovery)return recovery;
 const current=localStorage.getItem(STORAGE_KEY);
 if(current)return current;
 const legacyKey=Object.keys(localStorage).filter(key=>LEGACY_KEY.test(key))
  .sort((a,b)=>Number(b.match(/\d+$/)?.[0]||0)-Number(a.match(/\d+$/)?.[0]||0))[0];
 return legacyKey?localStorage.getItem(legacyKey):null;
}

function clearCompetingBrowserSaves() {
 for(const key of Object.keys(localStorage)){
  if(key===STORAGE_KEY||key===RECOVERY_KEY||LEGACY_KEY.test(key))localStorage.removeItem(key);
 }
}

function normalize(settings, base) {
 if (typeof settings !== 'object' || settings === null || typeof base !== 'object' || base === null) return clone(base);
 if (Array.isArray(base)) return base.map((value,index)=>normalize(settings[index],value));
 const out=clone(settings);
 for(const key of Object.keys(base)) out[key]=settings[key]==null?clone(base[key]):typeof base[key]==='object'?normalize(settings[key],base[key]):settings[key];
 return out;
}

function migrateProfile(settings) {
 settings.bloom ??= {};
 for (const layer of ["stars", "planet", "clouds", "atmosphere", "text"]) {
  const amount = settings.bloom[layer];
  settings.bloom[layer] = Number.isFinite(amount) ? Math.min(2, Math.max(0, amount)) : 0;
 }
 const planet=settings.planet;
 planet.scaleRevealVersion=1;
 planet.scaleRevealEnabled ??= true;
 planet.scaleRevealFrom ??= 0;
 planet.scaleRevealTo ??= 200;
 planet.scaleRevealDuration ??= planet.fadeDuration ?? 2200;
 settings.stars.speedX ??= 0.5;
 delete settings.stars.revealDelay;
 delete settings.stars.revealDuration;
 settings.layout.lineStepX ??= 0;
 settings.layout.wrapTiltX ??= 0;
 settings.layout.wrapTiltY ??= 0;
 settings.hover ??= {};
 settings.hover.shimmerEnabled ??= true;
 settings.hover.shimmerDuration ??= 900;
 settings.hover.shimmerBrightness ??= 1.2;
 settings.hover.shimmerWidth ??= 0.22;
 settings.hover.shimmerColorMix ??= 1;
 if (settings.planet?.textureLiquidVersion !== 3) {
  Object.assign(settings.planet, {
   textureLiquidVersion: 3,
   liquidTextureComplexity: settings.planet.liquidTextureComplexity ?? 1
  });
 }
 if (settings.text?.materialVersion !== 3) {
  Object.assign(settings.text, {
   materialVersion: 3,
   bevelDepth: 0.018,
   bevelSize: 0.003,
   highlightSharpness: 0.68,
   rimIntensity: 0.28,
   lightAzimuth: -32,
   lightElevation: 28
  });
 }
 return settings;
}

function defaultProfiles() {
 let profiles;
 if (defaults.profiles?.desktop && defaults.profiles?.mobile) {
  profiles = {
   desktop: migrateProfile(clone(defaults.profiles.desktop)),
   mobile: migrateProfile(clone(defaults.profiles.mobile))
  };
 } else {
  const desktop=migrateProfile(clone(defaults));
  profiles = {desktop,mobile:clone(desktop)};
 }
 return applyCmsContactText(profiles);
}

function applyCmsContactText(profiles) {
 for (const mode of ['desktop', 'mobile']) {
  const items = contactContent.profiles?.[mode];
  if (!Array.isArray(items)) continue;
  profiles[mode].text.items = items
   .filter(item => typeof item?.label === 'string' && typeof item?.href === 'string' && /^(https?:\/\/|mailto:|tel:)/i.test(item.href))
   .map(item => ({
    label: item.label,
    text: typeof item.text === 'string' ? item.text : item.label,
    href: item.href,
    copyValue: typeof item.copyValue === 'string' ? item.copyValue : ''
   }));
 }
 return profiles;
}

function migrateSaved(saved, base) {
 if (saved?.profiles?.desktop && saved?.profiles?.mobile) {
  return applyCmsContactText({
   desktop:migrateProfile(normalize(saved.profiles.desktop,base.desktop)),
   mobile:migrateProfile(normalize(saved.profiles.mobile,base.mobile))
  });
 }
 const legacy=migrateProfile(normalize(saved,base.desktop));
 return applyCmsContactText({desktop:legacy,mobile:clone(legacy)});
}

function createContactSettings(){
 const base=defaultProfiles();
 let profiles=$state(clone(base));
 let screenProfile=$state('desktop');
 let previewProfile=$state(null);
 let loading=$state(browser),loadError=$state(''),saving=$state(false);

 if(browser){
  const media=matchMedia(MOBILE_QUERY);
  const updateScreen=()=>screenProfile=media.matches?'mobile':'desktop';
  updateScreen();
  media.addEventListener('change',updateScreen);
 }

 $effect.root(()=>{$effect(()=>{
  if(browser){
   const current=profiles[previewProfile||screenProfile];
   document.documentElement.style.setProperty('--heading-font',`'${current.text.fontFamily||'NeueMetana'}', sans-serif`);
  }
 })});

 async function writeSharedSave(snapshot){
  const response=await fetch('/api/contact-settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(snapshot)});
  if(!response.ok||!(await response.json()).ok)return false;
  clearCompetingBrowserSaves();
  return true;
 }
 async function hydrate(){
  loading=true;loadError='';
  try{
   const response=await fetch('/api/contact-settings',{cache:'no-store'});
   if(response.ok){profiles=migrateSaved(await response.json(),base);clearCompetingBrowserSaves();return}
   if(response.status!==404)throw new Error('Saved settings could not be loaded. Retry before editing.');
   const recovered=browserRecoverySettings();
   if(!recovered)return;
   profiles=migrateSaved(JSON.parse(recovered),base);
   await writeSharedSave({profiles:clone(profiles)});
  }catch(error){loadError='Saved settings could not be loaded. Retry before editing.';console.error('Could not load shared contact settings',error)}
  finally{loading=false}
 }
 if(browser)void hydrate();
 async function saveToBrowser(){
  if(!browser||loading||loadError||saving)return false;
  saving=true;
  try{return await writeSharedSave({profiles:clone(profiles)})}catch{return false}finally{saving=false}
 }
 async function saveToFile(){
  if(loading||loadError||saving)return false;
  saving=true;
  try{
   // Persist the exact same snapshot first. Writing the source JSON triggers
   // Vite HMR, so the next module instance must not restore an older browser copy.
   const snapshot={profiles:clone(profiles)};
   if(browser&&!await writeSharedSave(snapshot))return false;
   const response=await fetch('/api/save-contact-settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(snapshot)});
   return response.ok&&!!(await response.json()).ok;
  }catch{return false}finally{saving=false}
 }
 function reset(){
  const fresh=defaultProfiles();
  for(const mode of ['desktop','mobile']){
   for(const key of Object.keys(profiles[mode]))delete profiles[mode][key];
   Object.assign(profiles[mode],fresh[mode]);
  }
 }
 function setPreviewProfile(mode){
  // Profiles are normalized when they are loaded or reset. Re-normalizing the
  // live proxy while merely opening the toolbox can replace recently edited
  // values with defaults, so profile previewing must be a non-mutating switch.
  if(mode==='desktop'||mode==='mobile')previewProfile=mode;
  else previewProfile=null;
 }
 return{
  get loading(){return loading},
  get loadError(){return loadError},
  get saving(){return saving},
  retryLoad:hydrate,
  get values(){return profiles[previewProfile||screenProfile]},
  get profiles(){return profiles},
  get activeProfile(){return previewProfile||screenProfile},
  get screenProfile(){return screenProfile},
  setPreviewProfile,
  reset,
  saveToBrowser,
  saveToFile
 };
}
export const contactSettings=createContactSettings();
