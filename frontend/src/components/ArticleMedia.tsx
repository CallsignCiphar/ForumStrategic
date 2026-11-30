"use client";

import dynamic from 'next/dynamic';

// Render the original controls when present. Text-only articles do not ship their code.
export const ArticleEmbed = dynamic(() => import('./ArticleEmbed').then(module => module.ArticleEmbed));
export const PublicationDownload = dynamic(() => import('./PublicationDownload').then(module => module.PublicationDownload));
export const ReportCover = dynamic(() => import('./ReportCover').then(module => module.ReportCover));
