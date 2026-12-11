import { NextResponse } from "next/server";
import { ensureMypesTable, isDatabaseConfigured, type Mype } from "@/lib/db";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      configured: false,
      mypes: [] as Mype[],
      message:
        "DATABASE_URL no está configurada. Agrega tu URL de Neon en .env.local para guardar y listar MYPES.",
    });
  }

  try {
    const sql = await ensureMypesTable();
    const rows = await sql`
      SELECT id, nombre, ruc, rubro, distrito, descripcion, created_at
      FROM mypes
      ORDER BY created_at DESC
      LIMIT 50
    `;

    return NextResponse.json({
      configured: true,
      mypes: rows as Mype[],
    });
  } catch (error) {
    console.error("Error al consultar MYPES en Neon:", error);
    return NextResponse.json(
      {
        configured: true,
        error:
          "No se pudo conectar a Neon PostgreSQL. Verifica tu DATABASE_URL en .env.local.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "DATABASE_URL no está configurada. Configura tu base de datos Neon en .env.local primero.",
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const nombre = typeof body.nombre === "string" ? body.nombre.trim() : "";
    const ruc = typeof body.ruc === "string" ? body.ruc.trim() || null : null;
    const rubro = typeof body.rubro === "string" ? body.rubro.trim() : "";
    const distrito =
      typeof body.distrito === "string" ? body.distrito.trim() : "";
    const descripcion =
      typeof body.descripcion === "string"
        ? body.descripcion.trim() || null
        : null;

    if (!nombre || !rubro || !distrito) {
      return NextResponse.json(
        {
          error:
            "Los campos Nombre del negocio, Rubro y Distrito son obligatorios.",
        },
        { status: 400 }
      );
    }

    const sql = await ensureMypesTable();
    const inserted = await sql`
      INSERT INTO mypes (nombre, ruc, rubro, distrito, descripcion)
      VALUES (${nombre}, ${ruc}, ${rubro}, ${distrito}, ${descripcion})
      RETURNING id, nombre, ruc, rubro, distrito, descripcion, created_at
    `;

    return NextResponse.json(
      { mype: inserted[0] as Mype },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error al registrar MYPE en Neon:", error);
    return NextResponse.json(
      {
        error:
          "Ocurrió un error al guardar la MYPE en Neon. Revisa los logs del servidor.",
      },
      { status: 500 }
    );
  }
}
