import type { AppProps } from 'next/app'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from '../lib/authContext'
import { PreferencesProvider } from '../lib/preferencesContext'
import '../styles/globals.css'

export default function App({ Component, pageProps }: AppProps) {
  return (
    <PreferencesProvider>
      <AuthProvider>
        <Component {...pageProps} />
        <Toaster
          position="top-center"
          gutter={10}
          containerStyle={{ top: 76, zIndex: 5000 }}
          toastOptions={{
            duration: 4500,
            style: {
              fontFamily: "'DM Sans', 'Noto Sans Ethiopic', sans-serif",
              fontSize: '14px',
              fontWeight: 600,
              background: '#0F172A',
              color: '#fff',
              borderRadius: '14px',
              padding: '12px 16px',
              boxShadow: '0 16px 36px rgba(15, 23, 42, 0.22)',
              maxWidth: '460px',
            },
            success: {
              style: {
                background: '#065F46',
                color: '#ffffff',
                border: '1px solid #10B981',
              },
              iconTheme: { primary: '#6EE7B7', secondary: '#065F46' },
            },
            error: {
              duration: 5500,
              style: {
                background: '#991B1B',
                color: '#ffffff',
                border: '1px solid #F87171',
              },
              iconTheme: { primary: '#FCA5A5', secondary: '#991B1B' },
            },
          }}
        />
      </AuthProvider>
    </PreferencesProvider>
  )
}
