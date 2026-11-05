import './newsroom-type.css';
import {Newspaper,CalendarDays,Megaphone} from 'lucide-react';
import type {NewsroomType} from '../../../../shared/newsroom-types';
export function NewsroomTypeLabel({type='Update'}:{type?:NewsroomType}){const Icon=type==='Event'?CalendarDays:type==='Press release'?Megaphone:Newspaper;return <span className="newsroom-type"><Icon size={13} aria-hidden/>{type}</span>;}
