import React from 'react';
import { createRoot } from 'react-dom/client';
import styles from './app.css';

function App() {
    return React.createElement('div', { className: styles.card },
        React.createElement('h1', null, 'onefile ', React.createElement('span', { className: styles.accent }, 'works')),
        React.createElement('p', null, 'This whole app is a single index.html — open it from file://.')
    );
}

createRoot(document.getElementById('app')).render(React.createElement(App));
