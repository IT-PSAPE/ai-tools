import {useEffect,useState} from 'react'

const pageArea=()=>document.querySelector<HTMLElement>('main.main')
/** Whether the page area (not the window) is at most `width` wide, so a tablet with the sidebar open counts as narrow. */
export function isNarrow(width:number){
 const w=pageArea()?.clientWidth
 return w?w<=width:window.matchMedia(`(max-width: ${width}px)`).matches
}
export function useNarrow(width:number){
 const [narrow,setNarrow]=useState(()=>isNarrow(width))
 useEffect(()=>{
  const main=pageArea()
  if(main&&typeof ResizeObserver!=='undefined'){
   const ro=new ResizeObserver(([e])=>{if(e.contentRect.width)setNarrow(e.contentRect.width<=width)})
   ro.observe(main);return()=>ro.disconnect()
  }
  const mq=window.matchMedia(`(max-width: ${width}px)`)
  const update=()=>setNarrow(mq.matches)
  update();mq.addEventListener('change',update)
  return()=>mq.removeEventListener('change',update)
 },[width])
 return narrow
}
