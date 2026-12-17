import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.jsx';
import { CountriesProvider } from './context/CountriesContext.jsx';
import { CountryPage } from './pages/CountryPage.jsx';
import { HistoryPage } from './pages/HistoryPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { PlayPage } from './pages/PlayPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <CountriesProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/play" element={<PlayPage />} />
            <Route path="/country/:code" element={<CountryPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Layout>
      </CountriesProvider>
    </BrowserRouter>
  );
}
