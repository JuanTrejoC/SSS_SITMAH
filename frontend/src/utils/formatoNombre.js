import { PERSONAL_SITMAH } from '../data/personalSitmah';

/**
 * Normaliza una cadena para comparaciones: sin acentos, mayúsculas y espacios simples.
 */
export function limpiarParaComparar(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

// Palabras institucionales / genéricas que NO representan nombres de personas
const PALABRAS_NO_PERSONA = new Set([
  'ADMINISTRADOR', 'ADMIN', 'GESTOR', 'INFRAESTRUCTURA', 'SISTEMAS', 'SOPORTE',
  'BODEGA', 'ALMACEN', 'OFICINA', 'OFICINAS', 'DIRECCION', 'SUBDIRECCION',
  'JEFATURA', 'DEPARTAMENTO', 'ASIGNAR', 'ASIGNADO', 'VACANTE', 'PERSONAL',
  'USUARIO', 'TECNICO', 'TURNO', 'SITMAH', 'CCGO', 'CETRAM', 'RESGUARDO',
  'SEMAFORO', 'SEMAFOROS', 'TALLER', 'MODULO', 'ESTACION', 'CRUCERO',
  'PENDIENTE', 'NINGUNO', 'APLICA', 'SIN', 'GENERAL', 'COORDINACION',
  'UNIDAD', 'CONTABILIDAD', 'PRESUPUESTO', 'INVENTARIO', 'OPERACION',
  'LOGISTICA', 'INGENIERIA', 'JURIDICA', 'FINANZAS', 'PLANEACION',
  'SUPERVISION', 'RECEPCION', 'CASETA', 'VIGILANCIA', 'PATIO', 'TERMINAL',
  'ENCARGADO', 'RESPONSABLE', 'AUXILIAR', 'ASISTENTE', 'PRUEBA', 'TEST',
  'EQUIPO', 'STOCK', 'DISPONIBLE', 'BAJA', 'REPARACION', 'SALA', 'JUNTAS',
  'COMUNICACION', 'SOCIAL', 'CONTRALORIA', 'DESPACHO', 'INSPECCION', 'MESA'
]);

// Nombres de pila comunes en México / español (sin acentos, en mayúsculas)
const NOMBRES_PROPIOS = new Set([
  'AARON', 'ABIGAIL', 'ABRAHAM', 'ADAN', 'ADOLFO', 'ADRIAN', 'ADRIANA', 'AGUSTIN',
  'ALAN', 'ALBERTO', 'ALDAIR', 'ALDO', 'ALEJANDRA', 'ALEJANDRO', 'ALEX', 'ALEXANDER',
  'ALEXANDRA', 'ALEXIS', 'ALFONSO', 'ALFREDO', 'ALICIA', 'ALISON', 'ALLISON', 'ALMA',
  'ALVARO', 'AMADO', 'AMADOR', 'AMALIA', 'AMBROSIO', 'AMERICA', 'ANA', 'ANAHI',
  'ANAYELI', 'ANDREA', 'ANDRES', 'ANGEL', 'ANGELES', 'ANGELICA', 'ANIBAL', 'ANSELMO',
  'ANSIL', 'ANTONIO', 'APOLINAR', 'AQUILES', 'ARACELI', 'ARACELY', 'ARELI', 'ARELY',
  'ARIADNA', 'ARIANNA', 'ARISTEO', 'ARMANDO', 'ARNOLDO', 'ARNULFO', 'ARTEMIO', 'ARTURO',
  'AURELIA', 'AURELIO', 'AURORA', 'AVELINO', 'AXEL', 'BACILIO', 'BALTAZAR', 'BARBARA',
  'BARTOLO', 'BASILIA', 'BASILIO', 'BEATRIZ', 'BENIGNO', 'BENITO', 'BENJAMIN', 'BERENICE',
  'BERNABE', 'BERNARDA', 'BERNARDINO', 'BERNARDO', 'BERTHA', 'BETTY', 'BIGVAI', 'BLANCA',
  'BONIFACIO', 'BRANDON', 'BRAYAN', 'BRENDA', 'BRIGIDA', 'BRUNO', 'BRYAN', 'CALIXTO',
  'CAMILA', 'CAMILO', 'CANDELARIA', 'CANDIDO', 'CARINA', 'CARLA', 'CARLOS', 'CARMELO',
  'CARMEN', 'CAROLINA', 'CASIMIRO', 'CATALINA', 'CAYETANO', 'CECILIA', 'CELEDONIO',
  'CELIA', 'CELINA', 'CELSO', 'CESAR', 'CHRISTIAN', 'CHRISTOPHER', 'CINTIA', 'CIPRIANO',
  'CIRILO', 'CIRO', 'CLARA', 'CLAUDIA', 'CLEMENTE', 'CLEOTILDE', 'CONCEPCION', 'CONSUELO',
  'CORNELIO', 'COSME', 'CRISPIN', 'CRISTIAN', 'CRISTINA', 'CRISTOBAL', 'CRISTOPHER',
  'CUAUHTEMOC', 'CYNTHIA', 'DAFNE', 'DALIA', 'DAMASO', 'DAMIAN', 'DANA', 'DANIEL',
  'DANIELA', 'DANNA', 'DARIO', 'DAVID', 'DELFINA', 'DELIA', 'DEMETRIO', 'DENISE',
  'DENNIS', 'DIANA', 'DIEGO', 'DIONISIO', 'DOLORES', 'DOMINGO', 'DONATO', 'DORA',
  'DULCE', 'DYLAN', 'EDELMIRA', 'EDGAR', 'EDITH', 'EDMUNDO', 'EDSON', 'EDUARDO',
  'EDWIN', 'EFRAIN', 'EFREN', 'EILA', 'ELDA', 'ELENA', 'ELIA', 'ELIAS', 'ELIGIO',
  'ELISEO', 'ELIZABETH', 'ELODIA', 'ELOY', 'ELSA', 'ELVIRA', 'EMANUEL', 'EMILIA',
  'EMILIANO', 'EMILIO', 'EMMA', 'EMMANUEL', 'ENCARNACION', 'ENOC', 'ENRIQUE', 'EPIFANIO',
  'ERENDIRA', 'ERIC', 'ERICK', 'ERIK', 'ERIKA', 'ERNESTINA', 'ERNESTO', 'ESLI',
  'ESMERALDA', 'ESPERANZA', 'ESTEBAN', 'ESTEFANIA', 'ESTELA', 'ESTER', 'ESTHER',
  'EUGENIA', 'EUGENIO', 'EULALIA', 'EULOGIO', 'EUNICE', 'EUSEBIO', 'EVA', 'EVANGELINA',
  'EVARISTO', 'EVELIA', 'EVELIN', 'EVELYN', 'EVERARDO', 'EZEQUIEL', 'FABIAN', 'FABIOLA',
  'FATIMA', 'FAUSTINO', 'FAUSTO', 'FEDERICO', 'FELICIANO', 'FELIPA', 'FELIPE', 'FELIX',
  'FERMIN', 'FERNANDA', 'FERNANDO', 'FIDEL', 'FIDENCIO', 'FILIBERTO', 'FILOMENA',
  'FLAVIO', 'FLOR', 'FLORA', 'FLORENCIO', 'FLORENTINO', 'FORTINO', 'FRANCISCA',
  'FRANCISCO', 'FRIDA', 'FROYLAN', 'FULGENCIO', 'GABINO', 'GABRIEL', 'GABRIELA',
  'GAEL', 'GASPAR', 'GEMA', 'GENARO', 'GENOVEVA', 'GEORGINA', 'GERARDO', 'GERMAN',
  'GERONIMO', 'GILBERTO', 'GILDA', 'GIOVANNA', 'GIOVANNI', 'GISELA', 'GLADYS', 'GLORIA',
  'GONZALO', 'GRACIELA', 'GRECIA', 'GREGORIO', 'GRISELDA', 'GUADALUPE', 'GUILLERMO',
  'GUMERSINDO', 'GUSTAVO', 'HARUMY', 'HECTOR', 'HELENA', 'HELIODORO', 'HERIBERTO',
  'HERMELINDA', 'HERMINIA', 'HERMINIO', 'HERNAN', 'HILARIA', 'HILARIO', 'HILDA',
  'HIPOLITO', 'HOMERO', 'HORACIO', 'HORTENCIA', 'HORTENSIA', 'HUGO', 'HUMBERTO', 'IAN',
  'IBRAN', 'IDALIA', 'IDALIFF', 'IGNACIA', 'IGNACIO', 'ILDEFONSO', 'ILSE', 'IMELDA',
  'INES', 'INGRID', 'INOCENCIO', 'IRAN', 'IRENE', 'IRMA', 'IRVING', 'ISAAC', 'ISABEL',
  'ISABELA', 'ISAIAS', 'ISAURA', 'ISELA', 'ISIDORA', 'ISIDRO', 'ISMAEL', 'ISOLDA',
  'ISRAEL', 'ITZEL', 'IVAN', 'IVETTE', 'IVON', 'IVONNE', 'JACINTO', 'JACOBO',
  'JACQUELINE', 'JAIME', 'JAIRO', 'JANET', 'JAQUELINA', 'JARED', 'JAVIER', 'JAZMIN',
  'JEANET', 'JENNIFER', 'JENNY', 'JERONIMO', 'JESSICA', 'JESUS', 'JETZABETH', 'JIMENA',
  'JOAQUIN', 'JOCELYN', 'JOEL', 'JOHANA', 'JONAS', 'JONATHAN', 'JORGE', 'JOSE',
  'JOSEFINA', 'JOSELINE', 'JOSELYN', 'JOSUE', 'JOVANNY', 'JOVANY', 'JOVITA', 'JOYCE',
  'JUAN', 'JUANA', 'JUANITA', 'JUDITH', 'JULIA', 'JULIAN', 'JULIANA', 'JULIETA', 'JULIO',
  'JUSTINA', 'JUSTINO', 'JUSTO', 'KAREN', 'KARINA', 'KARLA', 'KATIA', 'KENIA', 'KEVIN',
  'KEYLA', 'LAURA', 'LAURO', 'LAZARO', 'LEOBARDO', 'LEON', 'LEONARDO', 'LEONEL',
  'LEONOR', 'LEOPOLDO', 'LESLIE', 'LESLY', 'LETICIA', 'LIDIA', 'LILIA', 'LILIAN',
  'LILIANA', 'LINA', 'LINDA', 'LIZ', 'LIZBETH', 'LIZETH', 'LORENA', 'LORENZA',
  'LORENZO', 'LOURDES', 'LUCAS', 'LUCERO', 'LUCIA', 'LUCIANO', 'LUCILA', 'LUCIO',
  'LUCRECIA', 'LUIS', 'LUISA', 'LUPITA', 'LUZ', 'MA', 'MACARIO', 'MACRINA', 'MAGALI',
  'MAGALY', 'MAGDALENA', 'MAITE', 'MANUEL', 'MANUELA', 'MARA', 'MARCELA', 'MARCELINO',
  'MARCELO', 'MARCIO', 'MARCO', 'MARCOS', 'MARGARITA', 'MARIA', 'MARIANA', 'MARIANO',
  'MARIBEL', 'MARICELA', 'MARICRUZ', 'MARIELA', 'MARILU', 'MARINA', 'MARINO', 'MARIO',
  'MARISA', 'MARISOL', 'MARITZA', 'MARIZA', 'MARLEN', 'MARLENE', 'MARTA', 'MARTHA',
  'MARTIN', 'MARTINA', 'MATEO', 'MATIAS', 'MATILDE', 'MAURA', 'MAURICIO', 'MAURO',
  'MAXIMILIANO', 'MAXIMO', 'MAYRA', 'MAYTE', 'MELANY', 'MELCHOR', 'MELINA', 'MELISSA',
  'MERCEDES', 'MICAELA', 'MICHEL', 'MICHELLE', 'MIGUEL', 'MILAGROS', 'MINERVA',
  'MIREIDY', 'MIREYA', 'MIRIAM', 'MIRNA', 'MODESTO', 'MOISES', 'MONICA', 'MONSERRAT',
  'MONTSERRAT', 'NADIA', 'NAHOMI', 'NAHUM', 'NANCY', 'NAOMI', 'NARCISO', 'NATALI',
  'NATALIA', 'NATALY', 'NATANAEL', 'NATIVIDAD', 'NAYELI', 'NAYELLI', 'NELIDA', 'NELLY',
  'NELSON', 'NEREIDA', 'NESTOR', 'NICOLAS', 'NICOLASA', 'NIDIA', 'NINA', 'NOE', 'NOEL',
  'NOEMI', 'NOHEMI', 'NORA', 'NORBERTO', 'NORMA', 'NUBIA', 'OBED', 'OCTAVIO', 'ODALIS',
  'ODETTE', 'ODILON', 'ODON', 'OFELIA', 'OLGA', 'OLIMPIA', 'OLIVA', 'OLIVER', 'OLIVIA',
  'OMAR', 'ONESIMO', 'ORALIA', 'ORALIO', 'ORLANDO', 'OSCAR', 'OSIRIS', 'OSMARET',
  'OSVALDO', 'OSWALDO', 'OTHON', 'OTILIA', 'OTONIEL', 'PABLO', 'PALOMA', 'PAMELA',
  'PAOLA', 'PASCUAL', 'PATRICIA', 'PATRICIO', 'PAULA', 'PAULINA', 'PAZ', 'PEDRO',
  'PERLA', 'PETRA', 'PIEDAD', 'PILAR', 'PLACIDO', 'POLO', 'PORFIRIO', 'PRISCILA',
  'PRUDENCIO', 'QUINTIN', 'RAFAEL', 'RAFAELA', 'RAMIRO', 'RAMON', 'RAMONA', 'RAQUEL',
  'RAUL', 'RAYMUNDO', 'REBECA', 'REFUGIO', 'REGINA', 'REINA', 'REINALDO', 'REMEDIOS',
  'REMIGIO', 'RENATA', 'RENATO', 'RENE', 'REY', 'REYNA', 'REYNALDO', 'RICARDO',
  'RIGOBERTO', 'RITA', 'ROBERTO', 'ROCIO', 'RODOLFO', 'RODRIGO', 'ROGELIO', 'ROLANDO',
  'ROMAN', 'ROMINA', 'ROMULO', 'RONALDO', 'ROQUE', 'ROSA', 'ROSALBA', 'ROSALIA',
  'ROSALINDA', 'ROSALIO', 'ROSARIO', 'ROSAURA', 'ROSELIA', 'ROSENDA', 'ROSENDO',
  'ROXANA', 'RUBEN', 'RUBI', 'RUBICEL', 'RUFINO', 'RUTH', 'SABINA', 'SABINO', 'SALMA',
  'SALOMON', 'SALVADOR', 'SAMANTA', 'SAMANTHA', 'SAMUEL', 'SANDRA', 'SANTIAGO', 'SANTOS',
  'SARA', 'SARAHI', 'SARAI', 'SATURNINO', 'SAUL', 'SCHEREZADA', 'SEBASTIAN', 'SELENE',
  'SERAFIN', 'SERGIO', 'SEVERO', 'SHALLULY', 'SHARON', 'SHEILA', 'SHIRLEY', 'SILVANA',
  'SILVESTRE', 'SILVIA', 'SIMON', 'SOCORRO', 'SOFIA', 'SOLEDAD', 'SONIA', 'SORAYA',
  'STEFANIA', 'STEPHANIE', 'SUSANA', 'SYLVIA', 'TABATA', 'TAMARA', 'TANIA', 'TATIANA',
  'TEODORO', 'TERESA', 'TERESITA', 'TIMOTEO', 'TIRSO', 'TOMAS', 'TOMASA', 'TRINIDAD',
  'ULISES', 'URBANO', 'URIEL', 'URSULA', 'VALENTIN', 'VALENTINA', 'VALERIA', 'VALERIANO',
  'VALERIO', 'VANESA', 'VANESSA', 'VENANCIO', 'VERONICA', 'VICENTE', 'VICTOR', 'VICTORIA',
  'VIDAL', 'VIOLETA', 'VIRGILIO', 'VIRGINIA', 'VIRIDIANA', 'VIVIANA', 'WALTER',
  'WENCESLAO', 'WENDY', 'WILBER', 'WILBERT', 'WILFRIDO', 'WILLIAM', 'WILSON', 'XIMENA',
  'XIOMARA', 'XOCHIQUETZALY', 'XOCHITL', 'YADIRA', 'YAHIR', 'YAIR', 'YAMILET', 'YAMILETH',
  'YANET', 'YANETH', 'YARELI', 'YARETZI', 'YASMIN', 'YAZMIN', 'YESENIA', 'YESICA',
  'YESSENIA', 'YESSICA', 'YOLANDA', 'YOSELIN', 'YOSSELIN', 'YULIANA', 'YURIANA',
  'YURIDIA', 'ZAIRA', 'ZULEIMA', 'ZULEMA', 'ZURISADAI'
]);

// Apellidos comunes en México / Hidalgo / SITMAH (sin acentos, en mayúsculas)
const APELLIDOS_COMUNES = new Set([
  'ACOSTA', 'AGUILAR', 'AGUIRRE', 'AGUIRRRE', 'ALBA', 'ALCANTARA', 'ALEJANDRE', 'ALONSO',
  'ALPIZAR', 'ALVARADO', 'ALVAREZ', 'AMADOR', 'ANDA', 'ANDRADE', 'ANGELES', 'ARANDA',
  'ARELLANO', 'ARENAS', 'ARIAS', 'ARMENTA', 'ARREDONDO', 'ARREOLA', 'ARRIAGA', 'ARROYO',
  'ARTEAGA', 'AVALOS', 'AVILA', 'AVILES', 'AYALA', 'AZPEITIA', 'BADILLO', 'BAEZ',
  'BALDERAS', 'BALDERRAMA', 'BALTAZAR', 'BANOS', 'BAÑOS', 'BARAJAS', 'BARBOSA', 'BARRERA',
  'BARRIENTOS', 'BARRIOS', 'BARRON', 'BAUTISTA', 'BECERRA', 'BELTRAN', 'BENITEZ',
  'BERMUDEZ', 'BERNAL', 'BLANCO', 'BOCANEGRA', 'BOLANOS', 'BONFIL', 'BONILLA', 'BORJA',
  'BRAVO', 'BRIONES', 'BUENDIA', 'BUENO', 'BURGOS', 'BUSTAMANTE', 'BUSTOS', 'CABALLERO',
  'CABRERA', 'CADENA', 'CALDERON', 'CALLEJAS', 'CALVILLO', 'CAMACHO', 'CAMARENA',
  'CAMARILLO', 'CAMPOS', 'CANALES', 'CANO', 'CANTU', 'CARBAJAL', 'CARDENAS', 'CARDONA',
  'CARMONA', 'CARRANZA', 'CARRASCO', 'CARRENO', 'CARREÑO', 'CARREON', 'CARRERA',
  'CARRILLO', 'CARVAJAL', 'CASAS', 'CASILLAS', 'CASTANEDA', 'CASTAÑEDA', 'CASTELLANOS',
  'CASTILLEJOS', 'CASTILLO', 'CASTRO', 'CAZARES', 'CEBALLOS', 'CEDILLO', 'CEJA',
  'CENTENO', 'CEPEDA', 'CERECEDO', 'CERON', 'CERVANTES', 'CHACON', 'CHAPA', 'CHAVARRIA',
  'CHAVEZ', 'CHAVIRA', 'CHIO', 'CISNEROS', 'COBOS', 'COLIN', 'COLLAZO', 'CONDE',
  'CONTRERAS', 'CORDOBA', 'CORDOVA', 'CORES', 'CORNEJO', 'CORONA', 'CORONADO', 'CORRAL',
  'CORREA', 'CORTES', 'CORTEZ', 'COVARRUBIAS', 'CRESPO', 'CRUZ', 'CUELLAR', 'CUENCA',
  'CUEVAS', 'DAVALOS', 'DAVILA', 'DELGADO', 'DIAZ', 'DOMINGUEZ', 'DORANTES', 'DUARTE',
  'DUENAS', 'DURAN', 'ECHAVARRIA', 'ECHEVERRIA', 'EGUILUZ', 'ELIZONDO', 'ENCISO',
  'ENRIQUEZ', 'ESCALANTE', 'ESCAMILLA', 'ESCOBAR', 'ESCOBEDO', 'ESCORZA', 'ESPARZA',
  'ESPEJEL', 'ESPINO', 'ESPINOSA', 'ESPINOZA', 'ESQUIVEL', 'ESTEVEZ', 'ESTRADA', 'FABELA',
  'FALCON', 'FAVELA', 'FELIX', 'FERNANDEZ', 'FIERRO', 'FIGUEROA', 'FLORES', 'FLORIDA',
  'FONSECA', 'FRAGOSO', 'FRANCO', 'FRIAS', 'FUENTES', 'GAITAN', 'GALAN', 'GALARZA',
  'GALINDO', 'GALLARDO', 'GALLEGOS', 'GALVAN', 'GAMA', 'GAMBOA', 'GAMERO', 'GAMEZ',
  'GAONA', 'GARAY', 'GARCIA', 'GARIBAY', 'GARRIDO', 'GARZA', 'GAYOSSO', 'GAYTAN',
  'GERONIMO', 'GIL', 'GIRON', 'GODOY', 'GOMEZ', 'GONGORA', 'GONZALEZ', 'GORDILLO',
  'GRANADOS', 'GRIMALDO', 'GUDINO', 'GUERRA', 'GUERRERO', 'GUEVARA', 'GUILLEN',
  'GUTIERREZ', 'GUZMAN', 'HARO', 'HEREDIA', 'HERNANDEZ', 'HERRERA', 'HIDALGO', 'HINOJOSA',
  'HOYOS', 'HUERTA', 'HURTADO', 'IBARRA', 'IGLESIAS', 'INFANTE', 'INIGUEZ', 'ISIDRO',
  'ISLAS', 'JACOME', 'JAIMES', 'JARAMILLO', 'JASSO', 'JAUREGUI', 'JIMENEZ', 'JUAREZ',
  'JURADO', 'LANDEROS', 'LARA', 'LAZCANO', 'LEAL', 'LEDEZMA', 'LEIVA', 'LEMUS', 'LEON',
  'LEYVA', 'LIMA', 'LIMON', 'LINARES', 'LIRA', 'LLAMAS', 'LOERA', 'LOMELI', 'LONGORIA',
  'LOPEZ', 'LOZADA', 'LOZANO', 'LUCERO', 'LUEVANO', 'LUGO', 'LUNA', 'LURIA', 'MACEDO',
  'MACHADO', 'MACIAS', 'MADRID', 'MADRIGAL', 'MAGANA', 'MAGAÑA', 'MALDONADO', 'MANCILLA',
  'MANCILLAS', 'MANRIQUEZ', 'MANZANO', 'MARES', 'MARIANO', 'MARIN', 'MARQUEZ', 'MARROQUIN',
  'MARTINEZ', 'MATA', 'MATEOS', 'MATIAS', 'MAYA', 'MAYORGA', 'MEDELLIN', 'MEDINA',
  'MEDRANO', 'MEJIA', 'MELENDEZ', 'MELGOZA', 'MENA', 'MENCHACA', 'MENDEZ', 'MENDOZA',
  'MERCADO', 'MERINO', 'MEZA', 'MIRANDA', 'MIRELES', 'MOCTEZUMA', 'MOLINA', 'MONCADA',
  'MONDRAGON', 'MONREAL', 'MONROY', 'MONSIVAIS', 'MONTALVO', 'MONTANO', 'MONTAÑO',
  'MONTEMAYOR', 'MONTERO', 'MONTERREY', 'MONTERRUBIO', 'MONTES', 'MONTESINOS', 'MONTIEL',
  'MONTOYA', 'MONTUFFAR', 'MONZALVO', 'MORA', 'MORALES', 'MORAN', 'MORENO', 'MOSQUEDA',
  'MOTA', 'MOYA', 'MUNGUIA', 'MUNIZ', 'MUÑIZ', 'MUNOZ', 'MUÑOZ', 'MURILLO', 'MURO',
  'NAJERA', 'NARANJO', 'NATERA', 'NAVA', 'NAVARRETE', 'NAVARRO', 'NEGRETE', 'NERI',
  'NIETO', 'NIEVES', 'NINO', 'NIÑO', 'NOGUERA', 'NOLASCO', 'NORIEGA', 'NOVOA', 'NUNEZ',
  'NUÑEZ', 'OCAMPO', 'OCHOA', 'OJEDA', 'OLGUIN', 'OLIN', 'OLIVA', 'OLIVARES', 'OLIVAREZ',
  'OLIVAS', 'OLIVERA', 'OLIVO', 'OLMEDO', 'OLMOS', 'OLVERA', 'ONTIVEROS', 'ORDAZ',
  'ORDONEZ', 'ORDOÑEZ', 'ORNELAS', 'OROZCO', 'ORTA', 'ORTEGA', 'ORTIZ', 'OSORIO', 'OSUNA',
  'OVALLE', 'OVIEDO', 'PABLOS', 'PACHECO', 'PADILLA', 'PADRON', 'PAEZ', 'PALACIOS',
  'PALMA', 'PALOMARES', 'PALOMINO', 'PALOMO', 'PANIAGUA', 'PANTOJA', 'PARDO', 'PAREDES',
  'PARRA', 'PARTIDA', 'PATINO', 'PATIÑO', 'PAVON', 'PAZ', 'PEDRAZA', 'PEDROZA', 'PELAEZ',
  'PELAYO', 'PENA', 'PEÑA', 'PENALOZA', 'PEÑALOZA', 'PERALES', 'PERALTA', 'PERAZA',
  'PERDOMO', 'PEREA', 'PEREDO', 'PEREGRINO', 'PEREIRA', 'PEREYRA', 'PEREZ', 'PESQUERA',
  'PICAZO', 'PICHARDO', 'PIEDRA', 'PINA', 'PIÑA', 'PINEDA', 'PINO', 'PINON', 'PIÑON',
  'PINTO', 'PIZARRO', 'PLASCENCIA', 'PLATA', 'PLAZA', 'POLANCO', 'PONCE', 'PORTILLO',
  'POSADAS', 'POZOS', 'PRADO', 'PRECIADO', 'PRIETO', 'PUENTE', 'PUGA', 'PULIDO',
  'QUEVEDO', 'QUEZADA', 'QUIJANO', 'QUINTANA', 'QUINTANILLA', 'QUINTERO', 'QUIROGA',
  'QUIROZ', 'RABAGO', 'RAMIREZ', 'RAMOS', 'RANGEL', 'RASCON', 'RAYA', 'RAYAS', 'RAZO',
  'REAL', 'REGALADO', 'RENDON', 'RENTERIA', 'REQUENA', 'RESENDIZ', 'RETANA', 'REVELES',
  'REVILLA', 'REYES', 'REYNA', 'REYNOSO', 'RICO', 'RINCON', 'RIOS', 'RIVAS', 'RIVERA',
  'ROA', 'ROBLEDO', 'ROBLES', 'ROCHA', 'RODARTE', 'RODELA', 'RODRIGUEZ', 'ROJANO',
  'ROJAS', 'ROJO', 'ROLDAN', 'ROMAN', 'ROMERO', 'ROMO', 'ROSADO', 'ROSALES', 'ROSAS',
  'ROSETE', 'RUANO', 'RUBALCAVA', 'RUBIO', 'RUEDA', 'RUELAS', 'RUIZ', 'RUVALCABA',
  'SAAVEDRA', 'SABIDO', 'SAENZ', 'SAHAGUN', 'SAINZ', 'SALAMANCA', 'SALAS', 'SALAZAR',
  'SALCEDA', 'SALCEDO', 'SALCIDO', 'SALDANA', 'SALDAÑA', 'SALDIVAR', 'SALGADO',
  'SALGUERO', 'SALINAS', 'SALMERON', 'SAMPERIO', 'SANABRIA', 'SANCHEZ', 'SANDOVAL',
  'SANTACRUZ', 'SANTAMARIA', 'SANTANA', 'SANTIAGO', 'SANTILLAN', 'SANTOS', 'SANTOYO',
  'SARABIA', 'SAUCEDA', 'SAUCEDO', 'SEDANO', 'SEGOVIA', 'SEGURA', 'SEPULVEDA', 'SERNA',
  'SERRANO', 'SERRATO', 'SEVILLA', 'SIERRA', 'SIGALA', 'SILLER', 'SILVA', 'SIORDIA',
  'SKYNFIELD', 'SOBERANES', 'SOLANO', 'SOLER', 'SOLIS', 'SOLORIO', 'SOLORZANO', 'SOMOZA',
  'SORIA', 'SORIANO', 'SOSA', 'SOTELO', 'SOTO', 'SUAREZ', 'SUASTEGUI', 'TABARES',
  'TAFOLLA', 'TAFOYA', 'TALAVERA', 'TAMAYO', 'TAMEZ', 'TAPIA', 'TARANGO', 'TAVERA',
  'TEJADA', 'TEJEDA', 'TELLEZ', 'TELLO', 'TENORIO', 'TERAN', 'TERRAZAS', 'TERRONES',
  'TESTON', 'TIJERINA', 'TINOCO', 'TIRADO', 'TOBON', 'TOLEDO', 'TORIBIO', 'TORIZ',
  'TORRERO', 'TORRES', 'TOSTADO', 'TOVAR', 'TREJO', 'TREVINO', 'TREVIÑO', 'TRUJILLO',
  'TUDON', 'ULLOA', 'UNDA', 'URBINA', 'URIBE', 'URQUIZA', 'URRUTIA', 'URZUA', 'UVALLE',
  'VALADEZ', 'VALDES', 'VALDEZ', 'VALDIVIA', 'VALENCIA', 'VALENZUELA', 'VALERA',
  'VALERIO', 'VALLADARES', 'VALLE', 'VALLEJO', 'VALLES', 'VALVERDE', 'VANEGAS', 'VARELA',
  'VARGAS', 'VAZQUEZ', 'VEDIA', 'VEGA', 'VELA', 'VELARDE', 'VELASCO', 'VELAZCO',
  'VELAZQUEZ', 'VELEZ', 'VELIZ', 'VENEGAS', 'VENTURA', 'VERA', 'VERDIN', 'VERDUGO',
  'VERDUZCO', 'VERGARA', 'VIANA', 'VIDAL', 'VIDALES', 'VIDANA', 'VIEYRA', 'VIGIL',
  'VILLA', 'VILLAGOMEZ', 'VILLAGRAN', 'VILLALBA', 'VILLALOBOS', 'VILLALPANDO',
  'VILLALVA', 'VILLANUEVA', 'VILLAR', 'VILLARREAL', 'VILLASENOR', 'VILLASEÑOR',
  'VILLATORO', 'VILLAVICENCIO', 'VILLEGAS', 'VILLICANA', 'VITE', 'VIVEROS', 'VIZCAINO',
  'VIZCARRA', 'XICOTENCATL', 'XOCHIHUA', 'YANEZ', 'YAÑEZ', 'YBARRA', 'YEPES', 'YEPEZ',
  'ZABALA', 'ZACARIAS', 'ZALDIVAR', 'ZAMARRIPA', 'ZAMBRANO', 'ZAMORA', 'ZAMORANO',
  'ZAMUDIO', 'ZAPATA', 'ZAPOT', 'ZARAGOZA', 'ZARATE', 'ZARCO', 'ZAVALA', 'ZAVALETA',
  'ZAYAS', 'ZEPEDA', 'ZEQUERA', 'ZERMENO', 'ZERMEÑO', 'ZETINA', 'ZUBIA', 'ZUNIGA',
  'ZÚÑIGA', 'ZUÑIGA', 'ZURITA'
]);

const CONTINUACIONES_NOMBRE = new Set([
  'CARMEN', 'JESUS', 'LUZ', 'SOCORRO', 'ROSARIO', 'PILAR', 'GUADALUPE', 'LOURDES',
  'REFUGIO', 'ANGELES', 'DIOS', 'PAZ', 'CONCEPCION', 'ASUNCION', 'SALUD', 'DOLORES',
  'MERCEDES', 'CONSUELO', 'MILAGROS', 'SOLEDAD', 'TRINIDAD', 'FATIMA', 'BELEN', 'ROCIO'
]);

const INICIOS_NOMBRE_COMPUESTO = new Set([
  'MARIA', 'MA', 'MA.', 'JOSE', 'JUAN', 'LUIS', 'ANA', 'ROSA', 'JESUS', 'ANGEL'
]);

const PARTICULAS = new Set(['DE', 'DEL', 'LA', 'LAS', 'LOS', 'SAN', 'SANTA', 'VAN', 'VON', 'MC', 'MAC']);

// Índices precalculados del catálogo oficial PERSONAL_SITMAH (todos en formato APELLIDO(S) NOMBRE(S))
const CATALOGO_INDEX_EXACTO = new Map();
const CATALOGO_ENTRADAS = [];

(PERSONAL_SITMAH || []).forEach((p) => {
  const nombreCan = String(p?.nombre || '').trim().replace(/\s+/g, ' ').toUpperCase();
  if (!nombreCan) return;
  const norm = limpiarParaComparar(nombreCan);
  const tokensNorm = norm.split(' ').filter(Boolean);
  if (tokensNorm.length < 2) return;
  const claveOrdenada = [...tokensNorm].sort().join('|');
  if (!CATALOGO_INDEX_EXACTO.has(claveOrdenada)) {
    CATALOGO_INDEX_EXACTO.set(claveOrdenada, nombreCan);
  }
  CATALOGO_ENTRADAS.push({
    nombreCan,
    tokensNorm,
    tokenSet: new Set(tokensNorm)
  });
});

function agruparUnidades(palabrasOriginales) {
  const norm = palabrasOriginales.map(limpiarParaComparar);
  const unidades = [];
  let i = 0;

  while (i < palabrasOriginales.length) {
    // 1) Nombre compuesto con preposición: "MARIA DEL CARMEN", "MARIA DE LOS ANGELES", "JOSE DE JESUS"
    if (INICIOS_NOMBRE_COMPUESTO.has(norm[i])) {
      if (
        i + 3 < norm.length &&
        norm[i + 1] === 'DE' &&
        (norm[i + 2] === 'LA' || norm[i + 2] === 'LOS' || norm[i + 2] === 'LAS') &&
        CONTINUACIONES_NOMBRE.has(norm[i + 3])
      ) {
        unidades.push({
          texto: palabrasOriginales.slice(i, i + 4).join(' '),
          norm: norm.slice(i, i + 4).join(' '),
          tipoFijo: 'given'
        });
        i += 4;
        continue;
      }
      if (
        i + 2 < norm.length &&
        (norm[i + 1] === 'DE' || norm[i + 1] === 'DEL') &&
        CONTINUACIONES_NOMBRE.has(norm[i + 2])
      ) {
        unidades.push({
          texto: palabrasOriginales.slice(i, i + 3).join(' '),
          norm: norm.slice(i, i + 3).join(' '),
          tipoFijo: 'given'
        });
        i += 3;
        continue;
      }
    }

    // 2) Apellido compuesto con preposición: "DE LA CRUZ", "DE LOS SANTOS", "DEL VALLE", "DE LEON", "SAN JUAN"
    if (
      norm[i] === 'DE' &&
      i + 2 < norm.length &&
      (norm[i + 1] === 'LA' || norm[i + 1] === 'LOS' || norm[i + 1] === 'LAS')
    ) {
      unidades.push({
        texto: palabrasOriginales.slice(i, i + 3).join(' '),
        norm: norm.slice(i, i + 3).join(' '),
        tipoFijo: 'surname'
      });
      i += 3;
      continue;
    }

    if (PARTICULAS.has(norm[i]) && i + 1 < norm.length) {
      unidades.push({
        texto: palabrasOriginales.slice(i, i + 2).join(' '),
        norm: norm.slice(i, i + 2).join(' '),
        tipoFijo: 'surname'
      });
      i += 2;
      continue;
    }

    unidades.push({
      texto: palabrasOriginales[i],
      norm: norm[i],
      tipoFijo: null
    });
    i += 1;
  }

  return unidades;
}

function puntuarUnidad(unidad) {
  if (unidad.tipoFijo === 'given') return { given: 4, surname: -3 };
  if (unidad.tipoFijo === 'surname') return { given: -3, surname: 4 };

  const w = unidad.norm;
  const esNombre = NOMBRES_PROPIOS.has(w);
  const esApellido = APELLIDOS_COMUNES.has(w);

  if (esNombre && !esApellido) return { given: 3, surname: -2 };
  if (esApellido && !esNombre) return { given: -2, surname: 3 };
  if (esNombre && esApellido) return { given: 1, surname: 1 };
  return { given: 0, surname: 0 };
}

/**
 * Formatea cualquier nombre de persona para que SIEMPRE aparezca empezando por APELLIDO(S) NOMBRE(S).
 *
 * - Respeta nombres que ya empiezan por apellido (idempotente).
 * - Resuelve con prioridad exacta contra el catálogo oficial de PERSONAL_SITMAH.
 * - Para nombres fuera del catálogo, detecta nombres de pila vs apellidos (incluyendo compuestos "DE LA", "DEL", "MARIA DEL CARMEN", etc.).
 * - No altera textos institucionales/genéricos ("POR ASIGNAR", "ADMINISTRADOR", "BODEGA", etc.).
 *
 * @param {string} valor Nombre original
 * @param {{ mayusculas?: boolean }} [opciones] Por defecto `mayusculas: true`
 * @returns {string}
 */
export function formatearNombrePorApellido(valor, opciones = {}) {
  const { mayusculas = true } = opciones;
  if (valor == null) return '';

  const crudo = String(valor).trim().replace(/\s+/g, ' ');
  if (!crudo) return '';

  const salida = (txt) => (mayusculas ? txt.toUpperCase() : txt);

  // Si ya viene en formato "APELLIDOS, NOMBRES"
  if (crudo.includes(',')) {
    const partes = crudo.split(',').map(p => p.trim()).filter(Boolean);
    if (partes.length === 2) {
      return salida(`${partes[0]} ${partes[1]}`);
    }
    return salida(crudo);
  }

  // No alterar cadenas con números, correos, diagonales o paréntesis
  if (/[\d/@()]/.test(crudo)) {
    return salida(crudo);
  }

  const palabras = crudo.split(' ').filter(Boolean);
  if (palabras.length < 2) {
    return salida(crudo);
  }

  const tokensNorm = palabras.map(limpiarParaComparar);

  // No alterar textos institucionales o genéricos
  if (tokensNorm.some(t => PALABRAS_NO_PERSONA.has(t))) {
    return salida(crudo);
  }

  // 1) Coincidencia exacta por conjunto de palabras en el catálogo oficial SITMAH
  const claveOrdenada = [...tokensNorm].sort().join('|');
  const matchExacto = CATALOGO_INDEX_EXACTO.get(claveOrdenada);
  if (matchExacto) {
    return salida(matchExacto);
  }

  // 2) Coincidencia parcial inequívoca (ej. "MIGUEL MONZALVO" -> "MONZALVO MIGUEL")
  const tokensRelevantes = tokensNorm.filter(t => t.length >= 2 && !PARTICULAS.has(t));
  if (tokensRelevantes.length >= 2) {
    const candidatos = CATALOGO_ENTRADAS.filter(entry =>
      tokensRelevantes.every(t => entry.tokenSet.has(t))
    );
    if (candidatos.length === 1) {
      const ordenRef = candidatos[0].tokensNorm;
      const palabrasConIndice = palabras.map((palabra, idxOrig) => {
        const pos = ordenRef.indexOf(tokensNorm[idxOrig]);
        return { palabra, pos: pos === -1 ? 999 + idxOrig : pos, idxOrig };
      });
      palabrasConIndice.sort((a, b) => a.pos - b.pos || a.idxOrig - b.idxOrig);
      return salida(palabrasConIndice.map(x => x.palabra).join(' '));
    }
  }

  // 3) Análisis lingüístico para nombres fuera del catálogo
  const unidades = agruparUnidades(palabras);
  if (unidades.length < 2) {
    return salida(crudo);
  }

  const puntajes = unidades.map(puntuarUnidad);
  const k = unidades.length;

  // Evaluar mejor hipótesis "YA EMPIEZA POR APELLIDO" (s apellidos al inicio + k-s nombres al final)
  let mejorScoreApellidoPrimero = -Infinity;
  for (let s = 1; s < k; s++) {
    let score = 0.5; // ligera preferencia a conservar el orden original ante empate exacto
    if (k >= 3 && s === 2) score += 0.3; // en México lo más común son 2 apellidos
    for (let i = 0; i < s; i++) score += puntajes[i].surname;
    for (let i = s; i < k; i++) score += puntajes[i].given;
    if (score > mejorScoreApellidoPrimero) {
      mejorScoreApellidoPrimero = score;
    }
  }

  // Evaluar mejor hipótesis "EMPIEZA POR NOMBRE" (g nombres al inicio + k-g apellidos al final)
  let mejorScoreNombrePrimero = -Infinity;
  let mejorCorteG = -1;
  for (let g = 1; g < k; g++) {
    const numApellidos = k - g;
    let score = 0;
    if (k >= 3 && numApellidos === 2) score += 0.3; // en México lo más común son 2 apellidos
    for (let i = 0; i < g; i++) score += puntajes[i].given;
    for (let i = g; i < k; i++) score += puntajes[i].surname;
    if (score > mejorScoreNombrePrimero) {
      mejorScoreNombrePrimero = score;
      mejorCorteG = g;
    }
  }

  // Solo invertir si la hipótesis "NOMBRE(S) APELLIDO(S)" gana con claridad
  if (mejorCorteG > 0 && mejorScoreNombrePrimero > mejorScoreApellidoPrimero && mejorScoreNombrePrimero >= 2) {
    const apellidos = unidades.slice(mejorCorteG).map(u => u.texto);
    const nombres = unidades.slice(0, mejorCorteG).map(u => u.texto);
    return salida([...apellidos, ...nombres].join(' '));
  }

  return salida(crudo);
}

const PREPOSICIONES_MIN = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e']);

function capitalizarNombreSaludo(texto) {
  return String(texto || '')
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((palabra, idx) => {
      const lower = palabra.toLocaleLowerCase('es-MX');
      if (idx > 0 && PREPOSICIONES_MIN.has(lower)) return lower;
      return lower.charAt(0).toLocaleUpperCase('es-MX') + lower.slice(1);
    })
    .join(' ');
}

/**
 * Formatea un nombre de persona para saludos empezando por NOMBRE(S) APELLIDO(S) en formato título
 * (ej. "HERNANDEZ JOVANNY" -> "Jovanny Hernandez").
 */
export function formatearNombrePrimero(valor) {
  if (valor == null) return '';

  const crudo = String(valor).trim().replace(/\s+/g, ' ');
  if (!crudo) return '';

  if (/[\d/@()]/.test(crudo)) {
    return crudo;
  }

  const palabras = crudo.split(' ').filter(Boolean);
  if (palabras.length < 2) {
    return capitalizarNombreSaludo(crudo);
  }

  const tokensNorm = palabras.map(limpiarParaComparar);
  if (tokensNorm.some(t => PALABRAS_NO_PERSONA.has(t))) {
    return capitalizarNombreSaludo(crudo);
  }

  const unidades = agruparUnidades(palabras);
  if (unidades.length < 2) {
    return capitalizarNombreSaludo(crudo);
  }

  const puntajes = unidades.map(puntuarUnidad);
  const k = unidades.length;

  // Evaluar mejor hipótesis "EMPIEZA POR APELLIDO" (s apellidos al inicio + k-s nombres al final)
  let mejorScoreApellidoPrimero = -Infinity;
  let mejorCorteS = -1;
  for (let s = 1; s < k; s++) {
    let score = 0;
    if (k >= 3 && s === 2) score += 0.3;
    for (let i = 0; i < s; i++) score += puntajes[i].surname;
    for (let i = s; i < k; i++) score += puntajes[i].given;
    if (score > mejorScoreApellidoPrimero) {
      mejorScoreApellidoPrimero = score;
      mejorCorteS = s;
    }
  }

  // Evaluar mejor hipótesis "YA EMPIEZA POR NOMBRE" (g nombres al inicio + k-g apellidos al final)
  let mejorScoreNombrePrimero = -Infinity;
  for (let g = 1; g < k; g++) {
    const numApellidos = k - g;
    let score = 0.5; // ligera preferencia a conservar si ya empieza por nombre
    if (k >= 3 && numApellidos === 2) score += 0.3;
    for (let i = 0; i < g; i++) score += puntajes[i].given;
    for (let i = g; i < k; i++) score += puntajes[i].surname;
    if (score > mejorScoreNombrePrimero) {
      mejorScoreNombrePrimero = score;
    }
  }

  if (mejorCorteS > 0 && mejorScoreApellidoPrimero > mejorScoreNombrePrimero && mejorScoreApellidoPrimero >= 2) {
    const nombres = unidades.slice(mejorCorteS).map(u => u.texto);
    const apellidos = unidades.slice(0, mejorCorteS).map(u => u.texto);
    return capitalizarNombreSaludo([...nombres, ...apellidos].join(' '));
  }

  return capitalizarNombreSaludo(crudo);
}
