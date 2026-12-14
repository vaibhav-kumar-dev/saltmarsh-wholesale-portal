import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { initDb } from './lib/db.svelte.js'

initDb()
mount(App, { target: document.getElementById('app') })
