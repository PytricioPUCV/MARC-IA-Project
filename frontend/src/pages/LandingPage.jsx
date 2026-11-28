import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import UserMenu from '../components/chat/UserMenu';
import LoginModal from '../components/site/LoginModal';
import SiteFooter from '../components/site/SiteFooter';
import SiteHeader from '../components/site/SiteHeader';
import eneFoto from '../assets/ene.jpg';
import ibcFoto from '../assets/ibc.jpg';

const NAV = [
  { label: 'Qué puedes preguntar', href: '#temas' },
  { label: 'Cómo funciona', href: '#como' },
  { label: 'Cotización', to: '/cotizacion' },
];

// Temas que hoy cubre la base de conocimiento, con una pregunta de ejemplo.
const TEMAS = [
  ['Salas y accesos', '¿Dónde queda la biblioteca?', 'Edificios, salas, bibliotecas y rutas accesibles.'],
  ['Vida académica', '¿Cómo me reincorporo a mi carrera?', 'Calendario, reglamentos, claves horarias y docentes.'],
  ['Becas y servicios', '¿Cómo postulo a una beca?', 'Beneficios, seguro estudiantil y convenios tecnológicos.'],
  ['Trámites y aranceles', '¿Cómo cambio la contraseña del navegador académico?', 'Contactos de docencia, valores y formularios.'],
  ['Urgencias', '¿Qué hago ante una urgencia en el campus?', 'Protocolo de actuación.'],
];

const PASOS = [
  ['Inicia sesión', 'Usa tu cuenta institucional de Google.'],
  ['Pregunta', 'Escribe como hablarías con una persona de tu escuela.'],
  ['Revisa la fuente', 'Mira de qué documentos salió y califica si la respuesta te sirvió.'],
];

/** Conversación de ejemplo, con datos del documento del edificio IBC. */
function Ejemplo() {
  return (
    <div className="demo" role="group" aria-label="Ejemplo de conversación">
      <p className="question">¿Cómo llego a la sala IBC 2-3?</p>
      <div className="answer">
        <p>
          Entra al edificio Isabel Brown Caces por Av. Brasil 2241. La sala está en el{' '}
          <strong>piso 2</strong> y es la <strong>número 3</strong>.
        </p>
        <p>Puedes subir por la escalera o en ascensor.</p>
        <figure className="building-card">
          <img src={ibcFoto} alt="Fachada de la sede Isabel Brown Caces" />
          <figcaption>
            <span className="building-card-code">IBC</span>
            <span className="place-name">
              Isabel Brown Caces
              <small>Av. Brasil 2241, Valparaíso</small>
            </span>
          </figcaption>
        </figure>
        <div className="sources">
          <p className="demo-sources-title">Fuente</p>
          <ol className="sources-list">
            <li>
              <span className="sources-number" aria-hidden="true">1</span>
              <span>Edificio IBC<small>Campus y Sedes</small></span>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const [loginOpen, setLoginOpen] = useState(false);
  const { user } = useAuth();
  const { hash } = useLocation();

  // Al llegar desde otra página con un ancla, baja hasta la sección.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  const abrirLogin = () => setLoginOpen(true);
  const accion = user ? (
    <Link to="/chat" className="site-btn site-btn--primary">Ir al chat</Link>
  ) : (
    <button type="button" onClick={abrirLogin} className="site-btn site-btn--primary">
      Entrar con mi correo PUCV
    </button>
  );

  return (
    <div className="site">
      <SiteHeader homeHref="#inicio" links={NAV}>
        {user ? (
          <>
            <Link to="/chat" className="site-btn site-btn--primary">Ir al chat</Link>
            <UserMenu />
          </>
        ) : (
          <button type="button" onClick={abrirLogin} className="site-btn site-btn--primary">
            Iniciar sesión
          </button>
        )}
      </SiteHeader>
      <LoginModal isOpen={loginOpen} onClose={() => setLoginOpen(false)} />

      <main id="inicio">
        <section className="site-wrap hero">
          <div>
            <h1>Respuestas sobre la PUCV, con la fuente a la vista</h1>
            <p className="lead">
              Pregunta por trámites, fechas académicas, becas o cómo llegar a una sala. MARC-IA busca
              en los documentos de la universidad y te muestra de cuáles sacó la respuesta.
            </p>
            <div className="cta">
              {accion}
              <a href="#como" className="site-btn site-btn--plain">Ver cómo funciona</a>
            </div>
            {!user && <p className="hero-note">Solo para cuentas @mail.pucv.cl.</p>}
          </div>
          <Ejemplo />
        </section>

        <section id="temas" className="site-block">
          <div className="site-wrap">
            <h2>Qué puedes preguntar</h2>
            <p className="site-intro">Estos son los temas que hoy tiene la base de conocimiento.</p>
            <ul className="directory">
              {TEMAS.map(([tema, pregunta, detalle]) => (
                <li key={tema}>
                  <h3>{tema}</h3>
                  <p><q>{pregunta}</q>{detalle}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="como" className="site-block">
          <div className="site-wrap">
            <h2>Cómo funciona</h2>
            <ol className="route">
              {PASOS.map(([titulo, detalle]) => (
                <li key={titulo}>
                  <h3>{titulo}</h3>
                  <p>{detalle}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="site-block">
          <div className="site-wrap split">
            <div>
              <h2>Rutas pensadas para movilidad reducida</h2>
              <p className="site-intro">
                Activa la preferencia en tu perfil y MARC-IA prioriza rampas, ascensores y accesos
                nivelados cuando los documentos los mencionan.
              </p>
            </div>
            <div className="example" role="group" aria-label="Ejemplo con movilidad reducida activa">
              <p className="example-notice"><span aria-hidden="true">♿</span> Movilidad reducida activa</p>
              <div className="answer">
                <p>
                  Para llegar a la sala IBC 2-3, usa la <strong>rampa del acceso principal</strong> en
                  Av. Brasil 2241 y sube en <strong>ascensor</strong> hasta el piso 2.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="site-block closing">
          <div className="site-wrap split">
            <div>
              <h2>Ya puedes usar MARC-IA</h2>
              <p className="site-intro">¿Lo quieres para tu institución? Pide una cotización.</p>
              <div className="cta">
                {accion}
                <Link to="/cotizacion" className="site-btn site-btn--plain">Solicitar cotización</Link>
              </div>
            </div>
            <figure>
              <img src={eneFoto} alt="Escuela de Negocios y Economía, con el mar de fondo" loading="lazy" />
              <figcaption>Escuela de Negocios y Economía</figcaption>
            </figure>
          </div>
        </section>
      </main>

      <SiteFooter topicsAnchor="#temas" />
    </div>
  );
}
