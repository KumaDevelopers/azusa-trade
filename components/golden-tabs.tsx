"use client";

import {memo,useCallback,useEffect,useLayoutEffect,useMemo,useState,useSyncExternalStore} from "react";
import {defaultForexTargetProfile} from "../lib/golden-engine.mjs";
import {byId} from "../lib/instruments.mjs";
import {initialGoldenCosts,validateCosts} from "../lib/golden-display.mjs";
import type {ForexTargetProfile,GoldenCosts} from "../lib/golden-types";
import type {Market} from "../lib/types";
import {useMarketTabFeedState} from "./market-tabs";
import type {MarketFeedStore,MarketTab} from "./market-tabs";
import {emptyGoldenView,useGoldenSignals} from "./use-golden-signals";

type EngineState=ReturnType<typeof useGoldenSignals>;
function createStore(){
 const states=new Map<string,EngineState>();
 const listeners=new Map<string,Set<()=>void>>();
 return {
  get:(symbol:string)=>states.get(symbol),
  publish(symbol:string,state?:EngineState){
   if(state===states.get(symbol))return;
   if(state)states.set(symbol,state);else states.delete(symbol);
   listeners.get(symbol)?.forEach(fn=>fn());
  },
  subscribe(symbol:string,fn:()=>void){
   const set=listeners.get(symbol)??new Set<()=>void>();set.add(fn);listeners.set(symbol,set);
   return()=>{set.delete(fn);if(!set.size)listeners.delete(symbol);};
  }
 };
}
type Store=ReturnType<typeof createStore>;
export function useGoldenTabs(market:Market,source:string,enabled:boolean,profile:ForexTargetProfile){
 const [store]=useState(createStore);
 const subscribe=useCallback((fn:()=>void)=>store.subscribe(market.id,fn),[store,market.id]);
 const get=useCallback(()=>store.get(market.id),[store,market.id]);
 const empty=useMemo(()=>emptyGoldenView(market,source,enabled,profile),[market,source,enabled,profile]);
 const state=useSyncExternalStore(subscribe,get,()=>undefined);
 return {store,state:state??empty};
}
// Identity is a symbol + configured provider, NEVER the active chart or TF.
// Every open tab has exactly one worker; only the selected worker publishes
// updates to Terminal's subscribed view. A closed tab stops polling.
const GoldenWorker=memo(function GoldenWorker({symbol,frame,provider,feedStore,store,enabled,costs,profile,onInitialCosts}:MarketTab&{
 provider:string;feedStore:MarketFeedStore;store:Store;enabled:boolean;costs:GoldenCosts|null;profile:ForexTargetProfile;onInitialCosts:(id:string,costs:GoldenCosts)=>void;
}){
 const market=byId[symbol];
 const feed=useMarketTabFeedState({symbol,frame},provider,feedStore);
 const [observedSource,setObservedSource]=useState("");
 const crypto=market.category==="Crypto";
 useEffect(()=>{if(feed.source==="Binance Spot"||feed.source==="OKX Spot")setObservedSource(feed.source);},[feed.source]);
 const source=crypto?(provider==="okx"?"OKX Spot":provider==="binance"?"Binance Spot":observedSource):"biquote MT5";
 const reference=feed.bars.at(-1)?.close;
 const supported=["Crypto","Forex","Metals"].includes(market.category);
 useEffect(()=>{
  if(enabled&&supported&&!validateCosts(costs)&&typeof reference==="number"&&reference>0)onInitialCosts(symbol,initialGoldenCosts(market,reference));
 },[enabled,supported,costs,reference,symbol,market,onInitialCosts]);
 const result=useGoldenSignals(market,provider,source,enabled&&supported&&Boolean(source)&&Boolean(validateCosts(costs)),costs,profile);
 useLayoutEffect(()=>()=>store.publish(symbol),[store,symbol]);
 useLayoutEffect(()=>{store.publish(symbol,result);},[store,symbol,result]);
 return null;
});
export function GoldenTabWorkers({tabs,provider,feedStore,store,enabled,costs,profiles,onInitialCosts}:{
 tabs:MarketTab[];provider:string;feedStore:MarketFeedStore;store:Store;enabled:boolean;costs:Record<string,GoldenCosts>;profiles:Record<string,ForexTargetProfile>;onInitialCosts:(id:string,costs:GoldenCosts)=>void;
}){
 if(!enabled)return null;
 return tabs.map(tab=><GoldenWorker key={tab.symbol+":"+provider} {...tab} provider={provider} feedStore={feedStore} store={store} enabled={enabled} costs={validateCosts(costs[tab.symbol])?costs[tab.symbol]:null} profile={profiles[tab.symbol] ?? defaultForexTargetProfile(tab.symbol)} onInitialCosts={onInitialCosts}/>);
}
