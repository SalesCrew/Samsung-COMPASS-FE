import type { Metadata } from 'next';
import { PasswordRecovery } from '../components/PasswordRecovery';

export const metadata: Metadata = { title: 'Neues Passwort · Samsung SEC', referrer: 'no-referrer', robots: { index: false, follow: false } };

export default function NeuesPasswort() { return <PasswordRecovery />; }
