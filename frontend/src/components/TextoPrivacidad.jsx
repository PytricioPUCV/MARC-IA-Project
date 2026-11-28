import { Link } from 'react-router-dom';

/**
 * Texto de la política de privacidad, igual en la ventana del inicio de sesión
 * y en /privacidad. `linkTarget` permite abrir los enlaces en otra pestaña.
 *
 * No renombrar a PrivacyPolicy: los bloqueadores cortan `/privacypolicy.js`
 * y la app queda en blanco en desarrollo (ver bloqueadores.test.js).
 */
export default function TextoPrivacidad({ linkTarget }) {
  return (
    <div className="space-y-5 text-ink-soft text-sm leading-relaxed pr-2">
      <p className="bg-link/10 border border-link/40 p-4 rounded-xl text-link">
        En cumplimiento de la <strong>Ley N° 21.719</strong> sobre Protección de Datos Personales en Chile, y para garantizar tus derechos ARCOP, informamos los términos del tratamiento de tu información.
      </p>

      <div>
        <h3 className="text-ink font-semibold text-base mb-2 flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block"></span>
          1. Datos Recopilados
        </h3>
        <p>Al iniciar sesión en MARC-IA mediante Google OAuth, recopilamos tu nombre completo, correo institucional (@mail.pucv.cl) y foto de perfil. Durante el uso de la aplicación, almacenamos las consultas realizadas al asistente, las calificaciones y sugerencias que envías y configuraciones de perfil, como la preferencia de movilidad reducida.</p>
        <p className="mt-2">Sin necesidad de cuenta: si solicitas una cotización, guardamos tu nombre, correo y, si los indicas, institución y teléfono. Si envías una solicitud de privacidad, guardamos tu correo, el tipo de solicitud y lo que escribas.</p>
      </div>

      <div>
        <h3 className="text-ink font-semibold text-base mb-2 flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block"></span>
          2. Finalidad del Tratamiento
        </h3>
        <p>Tus datos se utilizan exclusivamente para:</p>
        <ul className="list-disc pl-5 mt-2 space-y-1">
          <li>Entregar respuestas personalizadas mediante el motor de IA.</li>
          <li>Adaptar las indicaciones de infraestructura y rutas según tus preferencias de accesibilidad.</li>
          <li>Mejorar la calidad del servicio mediante analíticas de uso. No son anónimas: los administradores pueden ver tus consultas, calificaciones y sugerencias junto a tu correo.</li>
          <li>Garantizar el acceso exclusivo a la comunidad universitaria.</li>
        </ul>
      </div>

      <div>
        <h3 className="text-ink font-semibold text-base mb-2 flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block"></span>
          3. Procesamiento con un proveedor externo de IA
        </h3>
        <p>Las respuestas del chat se generan con inteligencia artificial de <strong>DeepSeek</strong> (Hangzhou DeepSeek Artificial Intelligence Co., Ltd.), un proveedor externo con sede en China. Para cada consulta, MARC-IA le envía:</p>
        <ul className="list-disc pl-5 mt-2 space-y-1">
          <li>el texto de tu pregunta;</li>
          <li>fragmentos de documentos de la base de conocimiento relacionados con ella, que pueden incluir reportes validados;</li>
          <li>si tienes activada la preferencia de movilidad reducida, una instrucción para priorizar rutas accesibles, lo que revela esa preferencia al proveedor.</li>
        </ul>
        <p className="mt-2">MARC-IA no adjunta tu nombre, correo ni foto a la consulta. Si escribes datos personales en una pregunta, también se envían, así que evita incluirlos. El tratamiento puede ocurrir fuera de Chile y se rige además por las condiciones de DeepSeek y la legislación china.</p>
      </div>

      <div>
        <h3 className="text-ink font-semibold text-base mb-2 flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block"></span>
          4. Derechos ARCOP
        </h3>
        <p>Como titular de los datos, tienes derecho a solicitar el <strong>Acceso, Rectificación, Cancelación, Oposición y Portabilidad</strong>. Puedes eliminar tu cuenta en cualquier momento desde tu perfil: se borran tus conversaciones, el registro de tus consultas, tus calificaciones y tus sugerencias. El texto de las sugerencias que un administrador ya aprobó permanece en la base de conocimiento, sin tu nombre ni tu correo. Las solicitudes de cotización se conservan.</p>
        <p className="mt-2">Para ejercer cualquiera de estos derechos, tengas o no cuenta, envía una{' '}
          <Link to="/privacidad/solicitud" target={linkTarget} className="text-link font-medium underline underline-offset-2">solicitud de privacidad</Link>.
          Solo la ven los administradores de MARC-IA: no se publica, no se incorpora a la base de conocimiento ni se envía a la IA. La respuesta llega al correo indicado. La solicitud se conserva, incluso si eliminas tu cuenta, para poder responderla.</p>
      </div>

      <div>
        <h3 className="text-ink font-semibold text-base mb-2 flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block"></span>
          5. Consentimiento Explícito
        </h3>
        <p>Al aceptar esta política en la pantalla de inicio de sesión, otorgas tu consentimiento explícito e inequívoco para el tratamiento de tus datos personales y sensibles bajo los fines aquí descritos, incluido el envío a DeepSeek del punto 3. MARC-IA no vende tu información. La comparte con terceros solo para operar el servicio: Google (inicio de sesión), DeepSeek (respuestas) y Flow (pagos de cotizaciones).</p>
      </div>
    </div>
  );
}
