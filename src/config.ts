// ✏️ Edita aquí los datos de la fiesta. Todo el sitio los toma de este archivo.

export const evento = {
  /** Nombre de la quinceañera */
  nombre: 'Evangeline',
  apellido: 'Alfaro',
  titulo: 'Mis XV Años',

  /** Fecha y hora de la fiesta, formato AAAA-MM-DDTHH:MM */
  fechaISO: '2027-01-02T18:00',

  lugar: {
    nombre: 'Salón Escuela El Carmen',
    direccion: 'El Carmen Sur, Pocora, Limón',
    /** Enlace de Google Maps (opcional). Si lo dejas vacío se busca el nombre del salón. */
    mapa: 'https://www.google.com/maps/search/?api=1&query=597W%2B6WM%20Pocora%2C%20Lim%C3%B3n%2C%20Costa%20Rica',
  },

  bienvenida: [
    'Con el alma llena de alegría y el corazón repleto de sueños, celebro la etapa que siempre soñé.',
    'Acompáñame a dar la bienvenida a mis XV años en una noche mágica que quedará por siempre en mi memoria.',
  ],

  /** Frase del panel decorativo */
  cita: 'Tu presencia será el mejor regalo para hacer de esta noche un recuerdo inolvidable.',

  frase: 'Gracias por acompañarme en esta noche tan especial. Ayúdame a guardar cada momento: sube tus fotos y déjame unas palabras.',
  /** Hashtag opcional (deja '' para ocultarlo) */
  hashtag: '#XVEvangeline',
  /**
   * URL pública del sitio para los QR (ej: 'https://xv-evangeline.vercel.app').
   * Si la dejas vacía, la página /qr usa la dirección desde donde la abras.
   */
  siteUrl: 'https://15-a-os.vercel.app',
};
