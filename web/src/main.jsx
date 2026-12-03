// Entry point: renders the app. Dev builds also install the test-book seed (open ?seed).

import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app.jsx';
import { installSeed } from './dev/seed.js';

// DEV is set by build.mjs: true in `--dev` builds, false otherwise (the seed is then left out of the bundle)
if (DEV) installSeed();

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
