import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './app/router';
import { AppProviders } from './app/providers/AppProviders';

export function App() {
  return (
    <BrowserRouter>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </BrowserRouter>
  );
}

export default App;
