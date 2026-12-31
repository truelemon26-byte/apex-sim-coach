import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/barlow-condensed/500.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import '@fontsource/barlow-condensed/800.css'
import '@fontsource/barlow-condensed/700-italic.css'
import '@fontsource/barlow-condensed/800-italic.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/600.css'
import './styles.css'
import { installCaptionSafeArea } from './lib/captionSafeArea'

installCaptionSafeArea()

// v1.5.2: the light mid-race window (tray mode) loads only the small peek screen, not the whole app.
const peek = new URLSearchParams(location.search).get('mode') === 'peek'
const root = createRoot(document.getElementById('root')!)
if (peek) import('./RacePeek').then(({ RacePeek }) => root.render(<RacePeek />))
else import('./App').then(({ default: App }) => root.render(<React.StrictMode><App /></React.StrictMode>))
