import { describe, expect, it } from 'vitest';
import { readableSource, uniqueSources } from './sources';

describe('readableSource', () => {
  it.each([
    [
      '02_Informacion_Academica > Calendario_Academico > 01_Calendario_Academico',
      'Calendario Académico', 'Calendario Académico',
    ],
    [
      '01_Infraestructura_y_Mapas > Campus y Sedes > 02_TEXTO_Edificio_IBC_-_Estudiantes_PUCV',
      'Edificio IBC', 'Campus y Sedes',
    ],
    [
      '02_Informacion_Academica > 01_programa_asignatura_ica_4263_planeacion_y_creacion_de_negocios',
      'Programa asignatura ICA 4263 planeación y creación de negocios', 'Información Académica',
    ],
    [
      '02_Informacion_Academica > Reglamentos Estudiantiles > 1.Reglamento general de estudios',
      'Reglamento general de estudios', 'Reglamentos Estudiantiles',
    ],
    [
      '04_Tramites_Administrativos > Cambio de contrasena navegador > 01_Password_Navegador_Academico_-_Estudiantes_PUCV',
      'Password Navegador Académico', 'Cambio de contraseña navegador',
    ],
    [
      '04_Tramites_Administrativos > 01_enlaces_y_contactos_docencia_ICA.md',
      'Enlaces y contactos docencia ICA', 'Trámites Administrativos',
    ],
    [
      '06_Aranceles y Renuncias de Beneficio > 01_Valores_Primer_Ano',
      'Valores Primer Año', 'Aranceles y Renuncias de Beneficio',
    ],
  ])('convierte "%s"', (ruta, name, category) => {
    expect(readableSource(ruta)).toEqual({ name, category });
  });

  it('no muestra el identificador de un reporte validado', () => {
    const ruta = '99_Reportes_Validados > reporte_validado_45740439-17a5-489e-a32a-81e59c7fb1d0';
    expect(readableSource(ruta)).toEqual({ name: 'Reporte validado', category: 'Reportes Validados' });
  });

  it('omite la categoría genérica', () => {
    expect(readableSource('General > mi_documento')).toEqual({ name: 'Mi documento', category: '' });
  });

  it.each(['', undefined, 'Documento'])('tolera el título "%s"', (titulo) => {
    expect(readableSource(titulo).name).toBe('Documento');
  });
});

describe('uniqueSources', () => {
  it('cuenta una sola vez los fragmentos del mismo documento y respeta el orden', () => {
    const documentos = [{ titulo: 'A > b' }, { titulo: 'A > c' }, { titulo: 'A > b' }];
    expect(uniqueSources(documentos).map((f) => f.name)).toEqual(['B', 'C']);
  });

  it('acepta que no haya documentos', () => {
    expect(uniqueSources()).toEqual([]);
  });
});
