const db = require('../../../database/models');
const AppError = require('../../../utils/app-error');

// Utils
const { normalizeCode, normalizeText } = require('../../rutas/utils/rutas-service.utils');

// Auditoría
const { prepararAuditoria } = require('../../auditoria/utils/auditar-cambio.utils');

const { Zona, sequelize } = db;

// *********************************************************
// SERVICE: CREAR ZONA
// *********************************************************
const createZonaService = async ({
  codigo,
  nombre,
  descripcion = null,
  color = '#1976D2',
  poligono_geojson = null,
  centro_latitud = null,
  centro_longitud = null,
}) => {
  const normalizedCode = normalizeCode(codigo);
  const normalizedName = normalizeText(nombre);

  if (!normalizedCode || !normalizedName) {
    throw new AppError(
      'El código y nombre de la zona son obligatorios.',
      400,
      'ZONE_REQUIRED_FIELDS',
    );
  }

  if (
    descripcion !== null &&
    typeof descripcion !== 'string'
  ) {
    throw new AppError(
      'La descripción debe ser un texto o null.',
      400,
      'INVALID_ZONE_DESCRIPTION',
    );
  }

  return sequelize.transaction(async transaction => {
    // 1. Validar código entre registros no eliminados.
    const codigoDuplicado = await Zona.findOne({
      attributes: ['id_zona'],
      where: {
        codigo: normalizedCode,
      },
      paranoid: true,
      transaction,
    });

    if (codigoDuplicado) {
      throw new AppError(
        'El código de la zona ya está registrado.',
        409,
        'ZONE_CODE_ALREADY_EXISTS',
      );
    }

    // 2. Validar nombre entre registros no eliminados.
    const nombreDuplicado = await Zona.findOne({
      attributes: ['id_zona'],
      where: {
        nombre: normalizedName,
      },
      paranoid: true,
      transaction,
    });

    if (nombreDuplicado) {
      throw new AppError(
        'El nombre de la zona ya está registrado.',
        409,
        'ZONE_NAME_ALREADY_EXISTS',
      );
    }

    // 3. Preparar auditoría.
    const auditarZona = prepararAuditoria(
      'ZONA',
      'CREAR',
    );

    // 4. Crear zona.
    const zona = await Zona.create(
      {
        codigo: normalizedCode,
        nombre: normalizedName,
        descripcion: descripcion?.trim() || null,
        color,
        poligono_geojson,
        centro_latitud,
        centro_longitud,
        estado: true,
      },
      { transaction },
    );

    await zona.reload({ transaction });

    // 5. Auditar dentro de la misma transacción.
    await auditarZona(zona, transaction);

    return zona;
  });
};

module.exports = createZonaService;