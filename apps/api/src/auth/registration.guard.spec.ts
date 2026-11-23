import { describe,it,expect,vi } from 'vitest';
import type {ExecutionContext} from '@nestjs/common';
import {SessionRateGuard,RefreshRateGuard} from './registration.guard.js';
const context={switchToHttp:()=>({getRequest:()=>({socket:{remoteAddress:'127.0.0.1'}})})} as unknown as ExecutionContext;
describe('session endpoint quotas',()=>{
 it('keeps login protection independent from ordinary multi-page refresh traffic',()=>{
  const login=new SessionRateGuard();const refresh=new RefreshRateGuard();
  for(let i=0;i<60;i++)expect(refresh.canActivate(context)).toBe(true);
  expect(()=>refresh.canActivate(context)).toThrow();
  for(let i=0;i<60;i++)expect(login.canActivate(context)).toBe(true);
  expect(()=>login.canActivate(context)).toThrow();
 });
 it('restores quota after the window expires',()=>{
  vi.useFakeTimers();try{const login=new SessionRateGuard();for(let i=0;i<60;i++)login.canActivate(context);expect(()=>login.canActivate(context)).toThrow();vi.advanceTimersByTime(60001);expect(login.canActivate(context)).toBe(true);}finally{vi.useRealTimers();}
 });
});
