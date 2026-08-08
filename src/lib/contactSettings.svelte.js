import { browser } from '$app/environment';
import defaults from './contactSettings.json';
const STORAGE_KEY = 'contact-settings-v13';
function normalize(settings, base) {
 if (typeof settings !== 'object' || settings === null || typeof base !== 'object' || base === null) return base;
 if (Array.isArray(base)) return base.map((value,index)=>normalize(settings[index],value));
 const out={}; for(const key of Object.keys(base)) out[key]=settings[key]==null?JSON.parse(JSON.stringify(base[key])):typeof base[key]==='object'?normalize(settings[key],base[key]):settings[key]; return out;
}
function createContactSettings(){
 let settings=$state(JSON.parse(JSON.stringify(defaults)));
 if(browser){try{const saved=localStorage.getItem(STORAGE_KEY);if(saved)settings=normalize(JSON.parse(saved),JSON.parse(JSON.stringify(defaults)))}catch(error){console.error(error)}}
 $effect.root(()=>{$effect(()=>{if(browser){localStorage.setItem(STORAGE_KEY,JSON.stringify(settings));document.documentElement.style.setProperty('--heading-font',`'${settings.text?.fontFamily||'NeueMetana'}', sans-serif`)}})});
 async function saveToFile(){try{const response=await fetch('/api/save-contact-settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(settings)});return response.ok&&!!(await response.json()).ok}catch{return false}}
 function reset(){settings=JSON.parse(JSON.stringify(defaults))}
 return{get values(){return settings},reset,saveToFile};
}
export const contactSettings=createContactSettings();
