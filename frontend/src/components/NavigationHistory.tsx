"use client";
import {useEffect} from 'react';
import {trackNavigationHistory} from '@/lib/navigation-guard';
export function NavigationHistory(){useEffect(()=>{trackNavigationHistory();},[]);return null;}
