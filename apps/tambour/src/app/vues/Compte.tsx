import { useState } from 'react';
import { aller, appel, charger, useHash } from '../client';
import { annoncer, Attente, Champ, Marque, useAction } from '../ui';

type Mode = 'connexion' | 'inscription' | 'oubli' | 'nouveau';
export function Entree() {
  const hash = useHash();
  const jeton = hash.startsWith('nouveau-') ? hash.slice(8) : '';
  const retour = hash.startsWith('connexion-') ? hash.slice(10) : '';
  const [mode, setMode] = useState<Mode>(jeton ? 'nouveau' : hash === 'inscription' ? 'inscription' : 'connexion');
  const [email, setEmail] = useState('');
  const [mdp, setMdp] = useState('');
  const [faute, setFaute] = useState('');
  const { occupe, lancer } = useAction();
  const textes = { connexion: ['Content de te revoir', 'Se connecter'], inscription: ['Crée ton compte', 'Commencer gratuitement'], oubli: ['Mot de passe oublié', 'Recevoir un lien'], nouveau: ['Nouveau mot de passe', 'Enregistrer'] }[mode];
  const envoyer = async () => {
    if ((mode === 'inscription' || mode === 'nouveau') && mdp.length < 10) return setFaute('Dix caractères au moins.');
    setFaute('');
    await lancer('envoi', async () => {
      if (mode === 'oubli') { await appel('/compte/oubli', { email }); annoncer('Si un compte existe, le lien est parti. Il est valable une heure.'); return setMode('connexion'); }
      await appel(`/compte/${mode}`, mode === 'nouveau' ? { jeton, motDePasse: mdp } : { email, motDePasse: mdp });
      if (retour.startsWith('/oauth/autoriser?')) { location.href = retour; return; }
      if (jeton || hash) aller('semaine');
      await charger();
    });
  };
  return (
    <div className="entree">
      <header><Marque href="/" /></header>
      <main>
        <form className="panneau" onSubmit={(e) => { e.preventDefault(); void envoyer(); }}>
          <h1>{textes[0]}</h1>
          {retour && <p>Connecte-toi pour relier ton IA à Tambour.</p>}
          {mode !== 'nouveau' && <Champ libelle="E-mail">{(p) => <input {...p} className="saisie" type="email" name="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Champ>}
          {mode !== 'oubli' && <Champ libelle="Mot de passe" faute={faute || undefined} {...(mode !== 'connexion' ? { aide: 'Dix caractères au moins.' } : {})}>{(p) => <input {...p} className="saisie" type="password" name="motdepasse" autoComplete={mode === 'connexion' ? 'current-password' : 'new-password'} required value={mdp} onChange={(e) => setMdp(e.target.value)} />}</Champ>}
          <button className="b b-fort b-grand" disabled={!!occupe}>{occupe && <Attente />}{textes[1]}</button>
          <p className="actions" style={{ justifyContent: 'space-between' }}>
            {mode === 'connexion' ? <><button type="button" className="lien" onClick={() => setMode('inscription')}>Créer un compte</button><button type="button" className="lien" onClick={() => setMode('oubli')}>Mot de passe oublié</button></> : <button type="button" className="lien" onClick={() => setMode('connexion')}>J’ai déjà un compte</button>}
          </p>
          {mode === 'inscription' && <small className="gris">En créant un compte, tu acceptes les <a className="lien" href="/#conditions">conditions</a> et la <a className="lien" href="/#donnees">politique de données</a>.</small>}
        </form>
      </main>
    </div>
  );
}
