export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  captura: {
    Tables: {
      foto: {
        Row: {
          alto: number | null
          ancho: number | null
          bytes: number | null
          dispositivo: string | null
          estado_validacion: Database["captura"]["Enums"]["estado_validacion"]
          exif: Json | null
          id: string
          latitud: number | null
          longitud: number | null
          medicion_id: string
          origen: Database["captura"]["Enums"]["origen_foto"]
          phash: string | null
          ruta: string
          sha256: string
          subida_en: string
          subida_por: string | null
          tomada_en: string | null
        }
        Insert: {
          alto?: number | null
          ancho?: number | null
          bytes?: number | null
          dispositivo?: string | null
          estado_validacion?: Database["captura"]["Enums"]["estado_validacion"]
          exif?: Json | null
          id?: string
          latitud?: number | null
          longitud?: number | null
          medicion_id: string
          origen: Database["captura"]["Enums"]["origen_foto"]
          phash?: string | null
          ruta: string
          sha256: string
          subida_en?: string
          subida_por?: string | null
          tomada_en?: string | null
        }
        Update: {
          alto?: number | null
          ancho?: number | null
          bytes?: number | null
          dispositivo?: string | null
          estado_validacion?: Database["captura"]["Enums"]["estado_validacion"]
          exif?: Json | null
          id?: string
          latitud?: number | null
          longitud?: number | null
          medicion_id?: string
          origen?: Database["captura"]["Enums"]["origen_foto"]
          phash?: string | null
          ruta?: string
          sha256?: string
          subida_en?: string
          subida_por?: string | null
          tomada_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "foto_medicion_id_fkey"
            columns: ["medicion_id"]
            isOneToOne: false
            referencedRelation: "medicion"
            referencedColumns: ["id"]
          },
        ]
      }
      foto_chequeo: {
        Row: {
          chequeo: Database["captura"]["Enums"]["tipo_chequeo"]
          creado_en: string
          detalle: string | null
          estado: Database["captura"]["Enums"]["estado_chequeo"]
          foto_id: string
          id: string
          version_validador: string
        }
        Insert: {
          chequeo: Database["captura"]["Enums"]["tipo_chequeo"]
          creado_en?: string
          detalle?: string | null
          estado: Database["captura"]["Enums"]["estado_chequeo"]
          foto_id: string
          id?: string
          version_validador: string
        }
        Update: {
          chequeo?: Database["captura"]["Enums"]["tipo_chequeo"]
          creado_en?: string
          detalle?: string | null
          estado?: Database["captura"]["Enums"]["estado_chequeo"]
          foto_id?: string
          id?: string
          version_validador?: string
        }
        Relationships: [
          {
            foreignKeyName: "foto_chequeo_foto_id_fkey"
            columns: ["foto_id"]
            isOneToOne: false
            referencedRelation: "foto"
            referencedColumns: ["id"]
          },
        ]
      }
      foto_cobertura: {
        Row: {
          entrepano_prioridad: number
          foto_id: string
          fuente: Database["captura"]["Enums"]["fuente_cobertura"]
        }
        Insert: {
          entrepano_prioridad: number
          foto_id: string
          fuente: Database["captura"]["Enums"]["fuente_cobertura"]
        }
        Update: {
          entrepano_prioridad?: number
          foto_id?: string
          fuente?: Database["captura"]["Enums"]["fuente_cobertura"]
        }
        Relationships: [
          {
            foreignKeyName: "foto_cobertura_foto_id_fkey"
            columns: ["foto_id"]
            isOneToOne: false
            referencedRelation: "foto"
            referencedColumns: ["id"]
          },
        ]
      }
      foto_derivado: {
        Row: {
          analisis_id: string | null
          creado_en: string
          foto_id: string
          id: string
          parametros: Json
          ruta: string
          tipo: Database["captura"]["Enums"]["tipo_derivado"]
        }
        Insert: {
          analisis_id?: string | null
          creado_en?: string
          foto_id: string
          id?: string
          parametros?: Json
          ruta: string
          tipo: Database["captura"]["Enums"]["tipo_derivado"]
        }
        Update: {
          analisis_id?: string | null
          creado_en?: string
          foto_id?: string
          id?: string
          parametros?: Json
          ruta?: string
          tipo?: Database["captura"]["Enums"]["tipo_derivado"]
        }
        Relationships: [
          {
            foreignKeyName: "foto_derivado_foto_id_fkey"
            columns: ["foto_id"]
            isOneToOne: false
            referencedRelation: "foto"
            referencedColumns: ["id"]
          },
        ]
      }
      medicion: {
        Row: {
          actualizada_en: string
          creada_en: string
          creada_por: string | null
          edicion_id: string
          estado: Database["captura"]["Enums"]["estado_medicion"]
          ficha_id: string
          id: string
          motivo_anulacion: string | null
          pdv_id: string
          periodo: string
          planograma_id: string | null
        }
        Insert: {
          actualizada_en?: string
          creada_en?: string
          creada_por?: string | null
          edicion_id: string
          estado?: Database["captura"]["Enums"]["estado_medicion"]
          ficha_id: string
          id?: string
          motivo_anulacion?: string | null
          pdv_id: string
          periodo: string
          planograma_id?: string | null
        }
        Update: {
          actualizada_en?: string
          creada_en?: string
          creada_por?: string | null
          edicion_id?: string
          estado?: Database["captura"]["Enums"]["estado_medicion"]
          ficha_id?: string
          id?: string
          motivo_anulacion?: string | null
          pdv_id?: string
          periodo?: string
          planograma_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      transicion_valida: {
        Args: {
          p_desde: Database["captura"]["Enums"]["estado_medicion"]
          p_hacia: Database["captura"]["Enums"]["estado_medicion"]
        }
        Returns: boolean
      }
    }
    Enums: {
      estado_chequeo: "ok" | "advertencia" | "falla" | "pendiente"
      estado_medicion:
        | "borrador"
        | "fotos-cargadas"
        | "en-analisis"
        | "propuesta-lista"
        | "en-revision"
        | "cerrada"
        | "anulada"
      estado_validacion: "pendiente" | "valida" | "advertencia" | "rechazada"
      fuente_cobertura: "auditor" | "modelo"
      origen_foto: "app" | "whatsapp-documento" | "carga-manual"
      tipo_chequeo:
        | "resolucion"
        | "original"
        | "fecha"
        | "gps"
        | "duplicado"
        | "riel"
        | "angulo"
        | "desenfoque"
      tipo_derivado: "miniatura" | "rectificada" | "recorte"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  core: {
    Tables: {
      asignacion: {
        Row: {
          auditor_id: string
          id: string
          pdv_id: string
          vigencia: unknown
        }
        Insert: {
          auditor_id: string
          id?: string
          pdv_id: string
          vigencia: unknown
        }
        Update: {
          auditor_id?: string
          id?: string
          pdv_id?: string
          vigencia?: unknown
        }
        Relationships: [
          {
            foreignKeyName: "asignacion_auditor_id_fkey"
            columns: ["auditor_id"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignacion_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdv"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv: {
        Row: {
          barrio: string | null
          ciudad: string
          codigo: string
          creado_en: string
          estado: Database["core"]["Enums"]["estado_pdv"]
          id: string
          latitud: number | null
          longitud: number | null
          nombre: string
          programa_id: string
        }
        Insert: {
          barrio?: string | null
          ciudad: string
          codigo: string
          creado_en?: string
          estado?: Database["core"]["Enums"]["estado_pdv"]
          id?: string
          latitud?: number | null
          longitud?: number | null
          nombre: string
          programa_id: string
        }
        Update: {
          barrio?: string | null
          ciudad?: string
          codigo?: string
          creado_en?: string
          estado?: Database["core"]["Enums"]["estado_pdv"]
          id?: string
          latitud?: number | null
          longitud?: number | null
          nombre?: string
          programa_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdv_programa_id_fkey"
            columns: ["programa_id"]
            isOneToOne: false
            referencedRelation: "programa"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_ficha: {
        Row: {
          categoria: Database["plan"]["Enums"]["categoria"]
          id: string
          mueble: Database["plan"]["Enums"]["mueble"]
          pdv_id: string
          region: Database["plan"]["Enums"]["region"]
          registrado_en: string
          registrado_por: string | null
          variante_cubo: Database["plan"]["Enums"]["variante_cubo"]
          vigente_desde: string
          vigente_hasta: string | null
        }
        Insert: {
          categoria: Database["plan"]["Enums"]["categoria"]
          id?: string
          mueble: Database["plan"]["Enums"]["mueble"]
          pdv_id: string
          region: Database["plan"]["Enums"]["region"]
          registrado_en?: string
          registrado_por?: string | null
          variante_cubo: Database["plan"]["Enums"]["variante_cubo"]
          vigente_desde: string
          vigente_hasta?: string | null
        }
        Update: {
          categoria?: Database["plan"]["Enums"]["categoria"]
          id?: string
          mueble?: Database["plan"]["Enums"]["mueble"]
          pdv_id?: string
          region?: Database["plan"]["Enums"]["region"]
          registrado_en?: string
          registrado_por?: string | null
          variante_cubo?: Database["plan"]["Enums"]["variante_cubo"]
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pdv_ficha_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdv"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_ficha_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
        ]
      }
      programa: {
        Row: {
          cliente: string
          creado_en: string
          id: string
          nombre: string
        }
        Insert: {
          cliente: string
          creado_en?: string
          id?: string
          nombre: string
        }
        Update: {
          cliente?: string
          creado_en?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      usuario: {
        Row: {
          activo: boolean
          creado_en: string
          id: string
          nombre: string
          programa_id: string
          rol: Database["core"]["Enums"]["rol"]
        }
        Insert: {
          activo?: boolean
          creado_en?: string
          id: string
          nombre: string
          programa_id: string
          rol: Database["core"]["Enums"]["rol"]
        }
        Update: {
          activo?: boolean
          creado_en?: string
          id?: string
          nombre?: string
          programa_id?: string
          rol?: Database["core"]["Enums"]["rol"]
        }
        Relationships: [
          {
            foreignKeyName: "usuario_programa_id_fkey"
            columns: ["programa_id"]
            isOneToOne: false
            referencedRelation: "programa"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      estado_pdv: "activo" | "suspendido" | "retirado"
      rol:
        | "auditor-campo"
        | "supervisor"
        | "analista-haleon"
        | "ciencia-datos"
        | "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  evaluacion: {
    Tables: {
      caja_evaluada: {
        Row: {
          caja_id: string
          cuenta: boolean
          dudosa: boolean
          evaluacion_id: string
          grupo_codigo: string | null
          motivo: Database["evaluacion"]["Enums"]["motivo"]
        }
        Insert: {
          caja_id: string
          cuenta: boolean
          dudosa?: boolean
          evaluacion_id: string
          grupo_codigo?: string | null
          motivo: Database["evaluacion"]["Enums"]["motivo"]
        }
        Update: {
          caja_id?: string
          cuenta?: boolean
          dudosa?: boolean
          evaluacion_id?: string
          grupo_codigo?: string | null
          motivo?: Database["evaluacion"]["Enums"]["motivo"]
        }
        Relationships: [
          {
            foreignKeyName: "caja_evaluada_evaluacion_id_fkey"
            columns: ["evaluacion_id"]
            isOneToOne: false
            referencedRelation: "evaluacion"
            referencedColumns: ["id"]
          },
        ]
      }
      diff: {
        Row: {
          columna_observada: Json | null
          columna_plan_id: string | null
          entrepano_prioridad: number
          evaluacion_id: string
          indice: number
          tipo: Database["evaluacion"]["Enums"]["tipo_diff"]
        }
        Insert: {
          columna_observada?: Json | null
          columna_plan_id?: string | null
          entrepano_prioridad: number
          evaluacion_id: string
          indice: number
          tipo: Database["evaluacion"]["Enums"]["tipo_diff"]
        }
        Update: {
          columna_observada?: Json | null
          columna_plan_id?: string | null
          entrepano_prioridad?: number
          evaluacion_id?: string
          indice?: number
          tipo?: Database["evaluacion"]["Enums"]["tipo_diff"]
        }
        Relationships: [
          {
            foreignKeyName: "diff_evaluacion_id_fkey"
            columns: ["evaluacion_id"]
            isOneToOne: false
            referencedRelation: "evaluacion"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluacion: {
        Row: {
          analisis_id: string
          completa: boolean
          creada_en: string
          id: string
          puntaje_propuesto: number | null
          version_formula: string
          version_motor: string
          vigente: boolean
        }
        Insert: {
          analisis_id: string
          completa: boolean
          creada_en?: string
          id?: string
          puntaje_propuesto?: number | null
          version_formula: string
          version_motor: string
          vigente?: boolean
        }
        Update: {
          analisis_id?: string
          completa?: boolean
          creada_en?: string
          id?: string
          puntaje_propuesto?: number | null
          version_formula?: string
          version_motor?: string
          vigente?: boolean
        }
        Relationships: []
      }
      marca: {
        Row: {
          evaluacion_id: string
          id: number
          referencia: Json | null
          texto: string
          tipo: Database["evaluacion"]["Enums"]["tipo_marca"]
        }
        Insert: {
          evaluacion_id: string
          id?: never
          referencia?: Json | null
          texto: string
          tipo: Database["evaluacion"]["Enums"]["tipo_marca"]
        }
        Update: {
          evaluacion_id?: string
          id?: never
          referencia?: Json | null
          texto?: string
          tipo?: Database["evaluacion"]["Enums"]["tipo_marca"]
        }
        Relationships: [
          {
            foreignKeyName: "marca_evaluacion_id_fkey"
            columns: ["evaluacion_id"]
            isOneToOne: false
            referencedRelation: "evaluacion"
            referencedColumns: ["id"]
          },
        ]
      }
      resultado_grupo: {
        Row: {
          caras: number
          cumple: boolean
          entrepano_prioridad: number
          evaluacion_id: string
          evaluado: boolean
          grupo_codigo: string
          margen: number
          minimo: number
        }
        Insert: {
          caras: number
          cumple: boolean
          entrepano_prioridad: number
          evaluacion_id: string
          evaluado?: boolean
          grupo_codigo: string
          margen: number
          minimo: number
        }
        Update: {
          caras?: number
          cumple?: boolean
          entrepano_prioridad?: number
          evaluacion_id?: string
          evaluado?: boolean
          grupo_codigo?: string
          margen?: number
          minimo?: number
        }
        Relationships: [
          {
            foreignKeyName: "resultado_grupo_evaluacion_id_fkey"
            columns: ["evaluacion_id"]
            isOneToOne: false
            referencedRelation: "evaluacion"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      motivo:
        | "cara"
        | "apilado-valido"
        | "apilado-con-cubo"
        | "apilado-sin-cubo"
        | "apilado-no-valido"
        | "criterio"
        | "discrepancia"
        | "parado-no-permitido"
        | "fondo"
        | "intruso"
        | "no-identificable"
        | "otro-haleon"
        | "cubo"
        | "exhibidor"
        | "fuera-de-entrepano"
      tipo_diff:
        | "igual"
        | "pila-distinta"
        | "faltante"
        | "sustitucion"
        | "desorden"
        | "adicional"
        | "intruso"
        | "hueco"
        | "duda"
      tipo_marca:
        | "riesgo"
        | "criterio"
        | "supuesto"
        | "duda"
        | "intruso"
        | "no-visible"
        | "fuera"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  historico: {
    Tables: {
      auditoria_manual: {
        Row: {
          caras: number | null
          cumple: boolean | null
          datos_originales: Json
          entrepano_prioridad: number | null
          grupo_codigo: string | null
          id: string
          importacion_id: string
          minimo: number | null
          pdv_id: string
          periodo: string
          puntaje: number | null
        }
        Insert: {
          caras?: number | null
          cumple?: boolean | null
          datos_originales: Json
          entrepano_prioridad?: number | null
          grupo_codigo?: string | null
          id?: string
          importacion_id: string
          minimo?: number | null
          pdv_id: string
          periodo: string
          puntaje?: number | null
        }
        Update: {
          caras?: number | null
          cumple?: boolean | null
          datos_originales?: Json
          entrepano_prioridad?: number | null
          grupo_codigo?: string | null
          id?: string
          importacion_id?: string
          minimo?: number | null
          pdv_id?: string
          periodo?: string
          puntaje?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "auditoria_manual_importacion_id_fkey"
            columns: ["importacion_id"]
            isOneToOne: false
            referencedRelation: "importacion"
            referencedColumns: ["id"]
          },
        ]
      }
      importacion: {
        Row: {
          edicion_id: string | null
          errores: Json
          filas: number | null
          formato: string
          id: string
          importado_en: string
          importado_por: string | null
          programa_id: string
          ruta_archivo: string
        }
        Insert: {
          edicion_id?: string | null
          errores?: Json
          filas?: number | null
          formato: string
          id?: string
          importado_en?: string
          importado_por?: string | null
          programa_id: string
          ruta_archivo: string
        }
        Update: {
          edicion_id?: string | null
          errores?: Json
          filas?: number | null
          formato?: string
          id?: string
          importado_en?: string
          importado_por?: string | null
          programa_id?: string
          ruta_archivo?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  plan: {
    Tables: {
      arte_riel: {
        Row: {
          campana: string
          id: string
          ruta_imagen: string
          tipo_riel: string
          vigente_desde: string
          vigente_hasta: string | null
        }
        Insert: {
          campana: string
          id?: string
          ruta_imagen: string
          tipo_riel: string
          vigente_desde: string
          vigente_hasta?: string | null
        }
        Update: {
          campana?: string
          id?: string
          ruta_imagen?: string
          tipo_riel?: string
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "arte_riel_tipo_riel_fkey"
            columns: ["tipo_riel"]
            isOneToOne: false
            referencedRelation: "tipo_riel"
            referencedColumns: ["codigo"]
          },
        ]
      }
      categoria_edicion: {
        Row: {
          categoria: Database["plan"]["Enums"]["categoria"]
          edicion_id: string
          entrepanos: number
          nombre: string
          pago_mensual: number | null
          transferencia_minima: number | null
        }
        Insert: {
          categoria: Database["plan"]["Enums"]["categoria"]
          edicion_id: string
          entrepanos: number
          nombre: string
          pago_mensual?: number | null
          transferencia_minima?: number | null
        }
        Update: {
          categoria?: Database["plan"]["Enums"]["categoria"]
          edicion_id?: string
          entrepanos?: number
          nombre?: string
          pago_mensual?: number | null
          transferencia_minima?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "categoria_edicion_edicion_id_fkey"
            columns: ["edicion_id"]
            isOneToOne: false
            referencedRelation: "edicion"
            referencedColumns: ["id"]
          },
        ]
      }
      clase_visual: {
        Row: {
          alto: number | null
          ancho: number | null
          codigo: string
          color: string | null
          corto: string
          grupo_codigo: string | null
          marca: string
          nombre: string
          tinta: string | null
          tipo: Database["plan"]["Enums"]["tipo_clase"]
        }
        Insert: {
          alto?: number | null
          ancho?: number | null
          codigo: string
          color?: string | null
          corto: string
          grupo_codigo?: string | null
          marca: string
          nombre: string
          tinta?: string | null
          tipo: Database["plan"]["Enums"]["tipo_clase"]
        }
        Update: {
          alto?: number | null
          ancho?: number | null
          codigo?: string
          color?: string | null
          corto?: string
          grupo_codigo?: string | null
          marca?: string
          nombre?: string
          tinta?: string | null
          tipo?: Database["plan"]["Enums"]["tipo_clase"]
        }
        Relationships: [
          {
            foreignKeyName: "clase_visual_grupo_codigo_fkey"
            columns: ["grupo_codigo"]
            isOneToOne: false
            referencedRelation: "grupo"
            referencedColumns: ["codigo"]
          },
        ]
      }
      discrepancia: {
        Row: {
          codigo: string
          edicion_id: string
          estado: Database["plan"]["Enums"]["estado_discrepancia"]
          id: string
          respuesta: string | null
          resuelta_en: string | null
          resuelta_por: string | null
          supuesto: string
          texto: string
        }
        Insert: {
          codigo: string
          edicion_id: string
          estado?: Database["plan"]["Enums"]["estado_discrepancia"]
          id?: string
          respuesta?: string | null
          resuelta_en?: string | null
          resuelta_por?: string | null
          supuesto: string
          texto: string
        }
        Update: {
          codigo?: string
          edicion_id?: string
          estado?: Database["plan"]["Enums"]["estado_discrepancia"]
          id?: string
          respuesta?: string | null
          resuelta_en?: string | null
          resuelta_por?: string | null
          supuesto?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "discrepancia_edicion_id_fkey"
            columns: ["edicion_id"]
            isOneToOne: false
            referencedRelation: "edicion"
            referencedColumns: ["id"]
          },
        ]
      }
      edicion: {
        Row: {
          creado_en: string
          id: string
          nombre: string
          programa_id: string
          referencia_documento: string | null
          vigente_desde: string
          vigente_hasta: string | null
        }
        Insert: {
          creado_en?: string
          id?: string
          nombre: string
          programa_id: string
          referencia_documento?: string | null
          vigente_desde: string
          vigente_hasta?: string | null
        }
        Update: {
          creado_en?: string
          id?: string
          nombre?: string
          programa_id?: string
          referencia_documento?: string | null
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Relationships: []
      }
      grupo: {
        Row: {
          codigo: string
          color: string | null
          nombre: string
        }
        Insert: {
          codigo: string
          color?: string | null
          nombre: string
        }
        Update: {
          codigo?: string
          color?: string | null
          nombre?: string
        }
        Relationships: []
      }
      minimo_grupo: {
        Row: {
          entrepano_id: string
          grupo_codigo: string
          minimo: number
        }
        Insert: {
          entrepano_id: string
          grupo_codigo: string
          minimo: number
        }
        Update: {
          entrepano_id?: string
          grupo_codigo?: string
          minimo?: number
        }
        Relationships: [
          {
            foreignKeyName: "minimo_grupo_entrepano_id_fkey"
            columns: ["entrepano_id"]
            isOneToOne: false
            referencedRelation: "planograma_entrepano"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "minimo_grupo_grupo_codigo_fkey"
            columns: ["grupo_codigo"]
            isOneToOne: false
            referencedRelation: "grupo"
            referencedColumns: ["codigo"]
          },
        ]
      }
      planograma: {
        Row: {
          categoria: Database["plan"]["Enums"]["categoria"]
          edicion_id: string
          id: string
          mueble: Database["plan"]["Enums"]["mueble"]
          region: Database["plan"]["Enums"]["region_planograma"]
          variante_cubo: Database["plan"]["Enums"]["variante_cubo"]
        }
        Insert: {
          categoria: Database["plan"]["Enums"]["categoria"]
          edicion_id: string
          id?: string
          mueble: Database["plan"]["Enums"]["mueble"]
          region: Database["plan"]["Enums"]["region_planograma"]
          variante_cubo: Database["plan"]["Enums"]["variante_cubo"]
        }
        Update: {
          categoria?: Database["plan"]["Enums"]["categoria"]
          edicion_id?: string
          id?: string
          mueble?: Database["plan"]["Enums"]["mueble"]
          region?: Database["plan"]["Enums"]["region_planograma"]
          variante_cubo?: Database["plan"]["Enums"]["variante_cubo"]
        }
        Relationships: [
          {
            foreignKeyName: "planograma_edicion_id_fkey"
            columns: ["edicion_id"]
            isOneToOne: false
            referencedRelation: "edicion"
            referencedColumns: ["id"]
          },
        ]
      }
      planograma_columna: {
        Row: {
          entrepano_id: string
          id: string
          posicion: number
        }
        Insert: {
          entrepano_id: string
          id?: string
          posicion: number
        }
        Update: {
          entrepano_id?: string
          id?: string
          posicion?: number
        }
        Relationships: [
          {
            foreignKeyName: "planograma_columna_entrepano_id_fkey"
            columns: ["entrepano_id"]
            isOneToOne: false
            referencedRelation: "planograma_entrepano"
            referencedColumns: ["id"]
          },
        ]
      }
      planograma_entrepano: {
        Row: {
          id: string
          planograma_id: string
          prioridad: number
          tipo_riel: string
        }
        Insert: {
          id?: string
          planograma_id: string
          prioridad: number
          tipo_riel: string
        }
        Update: {
          id?: string
          planograma_id?: string
          prioridad?: number
          tipo_riel?: string
        }
        Relationships: [
          {
            foreignKeyName: "planograma_entrepano_planograma_id_fkey"
            columns: ["planograma_id"]
            isOneToOne: false
            referencedRelation: "planograma"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planograma_entrepano_tipo_riel_fkey"
            columns: ["tipo_riel"]
            isOneToOne: false
            referencedRelation: "tipo_riel"
            referencedColumns: ["codigo"]
          },
        ]
      }
      planograma_item: {
        Row: {
          clase_codigo: string
          columna_id: string
          nivel: number
          parado: boolean
        }
        Insert: {
          clase_codigo: string
          columna_id: string
          nivel: number
          parado?: boolean
        }
        Update: {
          clase_codigo?: string
          columna_id?: string
          nivel?: number
          parado?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "planograma_item_clase_codigo_fkey"
            columns: ["clase_codigo"]
            isOneToOne: false
            referencedRelation: "clase_visual"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "planograma_item_columna_id_fkey"
            columns: ["columna_id"]
            isOneToOne: false
            referencedRelation: "planograma_columna"
            referencedColumns: ["id"]
          },
        ]
      }
      regla_clase: {
        Row: {
          clase_codigo: string
          edicion_id: string
          pendiente: string | null
          puede_parado: boolean
          regla_apilado: Database["plan"]["Enums"]["regla_apilado"]
        }
        Insert: {
          clase_codigo: string
          edicion_id: string
          pendiente?: string | null
          puede_parado?: boolean
          regla_apilado: Database["plan"]["Enums"]["regla_apilado"]
        }
        Update: {
          clase_codigo?: string
          edicion_id?: string
          pendiente?: string | null
          puede_parado?: boolean
          regla_apilado?: Database["plan"]["Enums"]["regla_apilado"]
        }
        Relationships: [
          {
            foreignKeyName: "regla_clase_clase_codigo_fkey"
            columns: ["clase_codigo"]
            isOneToOne: false
            referencedRelation: "clase_visual"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "regla_clase_edicion_id_fkey"
            columns: ["edicion_id"]
            isOneToOne: false
            referencedRelation: "edicion"
            referencedColumns: ["id"]
          },
        ]
      }
      tipo_riel: {
        Row: {
          codigo: string
          nombre: string
          tipo_entrepano: string
        }
        Insert: {
          codigo: string
          nombre: string
          tipo_entrepano: string
        }
        Update: {
          codigo?: string
          nombre?: string
          tipo_entrepano?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      planograma_para: {
        Args: {
          p_categoria: Database["plan"]["Enums"]["categoria"]
          p_cubo: Database["plan"]["Enums"]["variante_cubo"]
          p_edicion: string
          p_mueble: Database["plan"]["Enums"]["mueble"]
          p_region: Database["plan"]["Enums"]["region"]
        }
        Returns: string
      }
    }
    Enums: {
      categoria: "diamante" | "oro" | "plata" | "bronce"
      estado_discrepancia: "abierta" | "confirmada" | "descartada"
      mueble: "gondola" | "multimarca"
      region: "costa" | "resto"
      region_planograma: "costa" | "resto" | "total"
      regla_apilado: "si" | "con-cubo" | "criterio" | "discrepancia" | "no"
      tipo_clase:
        | "producto"
        | "cubo"
        | "exhibidor"
        | "otro-haleon"
        | "no-haleon"
        | "desconocido"
      variante_cubo: "sin-cubo" | "cubo-advitabs" | "cubo-gripa-max"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  revision: {
    Tables: {
      alerta: {
        Row: {
          caja_id: string
          creada_en: string
          estado: Database["revision"]["Enums"]["estado_alerta"]
          id: string
          medicion_id: string
          motivo: string | null
          resuelta_en: string | null
          resuelta_por: string | null
          tipo: Database["revision"]["Enums"]["tipo_alerta"]
        }
        Insert: {
          caja_id: string
          creada_en?: string
          estado?: Database["revision"]["Enums"]["estado_alerta"]
          id?: string
          medicion_id: string
          motivo?: string | null
          resuelta_en?: string | null
          resuelta_por?: string | null
          tipo: Database["revision"]["Enums"]["tipo_alerta"]
        }
        Update: {
          caja_id?: string
          creada_en?: string
          estado?: Database["revision"]["Enums"]["estado_alerta"]
          id?: string
          medicion_id?: string
          motivo?: string | null
          resuelta_en?: string | null
          resuelta_por?: string | null
          tipo?: Database["revision"]["Enums"]["tipo_alerta"]
        }
        Relationships: []
      }
      conteo_grupo: {
        Row: {
          acepto_propuesta: boolean | null
          caras: number
          comentario: string | null
          cumple: boolean
          entrepano_prioridad: number
          grupo_codigo: string
          revision_id: string
        }
        Insert: {
          acepto_propuesta?: boolean | null
          caras: number
          comentario?: string | null
          cumple: boolean
          entrepano_prioridad: number
          grupo_codigo: string
          revision_id: string
        }
        Update: {
          acepto_propuesta?: boolean | null
          caras?: number
          comentario?: string | null
          cumple?: boolean
          entrepano_prioridad?: number
          grupo_codigo?: string
          revision_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conteo_grupo_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "revision"
            referencedColumns: ["id"]
          },
        ]
      }
      correccion: {
        Row: {
          caja_id: string | null
          campo: Database["revision"]["Enums"]["campo_correccion"]
          comentario: string | null
          creada_en: string
          id: string
          motivo: string | null
          revision_id: string
          valor_anterior: Json | null
          valor_nuevo: Json | null
        }
        Insert: {
          caja_id?: string | null
          campo: Database["revision"]["Enums"]["campo_correccion"]
          comentario?: string | null
          creada_en?: string
          id?: string
          motivo?: string | null
          revision_id: string
          valor_anterior?: Json | null
          valor_nuevo?: Json | null
        }
        Update: {
          caja_id?: string | null
          campo?: Database["revision"]["Enums"]["campo_correccion"]
          comentario?: string | null
          creada_en?: string
          id?: string
          motivo?: string | null
          revision_id?: string
          valor_anterior?: Json | null
          valor_nuevo?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "correccion_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "revision"
            referencedColumns: ["id"]
          },
        ]
      }
      dictamen: {
        Row: {
          creado_en: string
          detalle: Json
          firmado_en: string | null
          firmado_por: string | null
          hash_evidencia: string | null
          id: string
          medicion_id: string
          motivo_cambio: string | null
          puntaje_exhibicion: number
          reemplaza_a: string | null
          revision_id: string
          version: number
        }
        Insert: {
          creado_en?: string
          detalle: Json
          firmado_en?: string | null
          firmado_por?: string | null
          hash_evidencia?: string | null
          id?: string
          medicion_id: string
          motivo_cambio?: string | null
          puntaje_exhibicion: number
          reemplaza_a?: string | null
          revision_id: string
          version?: number
        }
        Update: {
          creado_en?: string
          detalle?: Json
          firmado_en?: string | null
          firmado_por?: string | null
          hash_evidencia?: string | null
          id?: string
          medicion_id?: string
          motivo_cambio?: string | null
          puntaje_exhibicion?: number
          reemplaza_a?: string | null
          revision_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "dictamen_reemplaza_a_fkey"
            columns: ["reemplaza_a"]
            isOneToOne: false
            referencedRelation: "dictamen"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dictamen_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "revision"
            referencedColumns: ["id"]
          },
        ]
      }
      muestra_ciega: {
        Row: {
          medicion_id: string
          periodo: string
          semilla: string
          sorteada_en: string
        }
        Insert: {
          medicion_id: string
          periodo: string
          semilla: string
          sorteada_en?: string
        }
        Update: {
          medicion_id?: string
          periodo?: string
          semilla?: string
          sorteada_en?: string
        }
        Relationships: []
      }
      revision: {
        Row: {
          auditor_id: string
          cerrada: string | null
          evaluacion_id: string | null
          id: string
          iniciada: string
          medicion_id: string
          modo: Database["revision"]["Enums"]["modo"]
        }
        Insert: {
          auditor_id: string
          cerrada?: string | null
          evaluacion_id?: string | null
          id?: string
          iniciada?: string
          medicion_id: string
          modo: Database["revision"]["Enums"]["modo"]
        }
        Update: {
          auditor_id?: string
          cerrada?: string | null
          evaluacion_id?: string | null
          id?: string
          iniciada?: string
          medicion_id?: string
          modo?: Database["revision"]["Enums"]["modo"]
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      campo_correccion:
        | "clase"
        | "existe"
        | "nivel"
        | "fondo"
        | "parado"
        | "cuenta"
      estado_alerta: "pendiente" | "confirmada" | "es-haleon" | "saltada"
      modo: "asistida" | "ciega"
      tipo_alerta: "intruso" | "no-identificable"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  vision: {
    Tables: {
      analisis: {
        Row: {
          creado_en: string
          error: string | null
          estado: Database["vision"]["Enums"]["estado_analisis"]
          id: string
          iniciado: string | null
          intento: number
          medicion_id: string
          pipeline_version_id: string
          terminado: string | null
          vigente: boolean
        }
        Insert: {
          creado_en?: string
          error?: string | null
          estado?: Database["vision"]["Enums"]["estado_analisis"]
          id?: string
          iniciado?: string | null
          intento?: number
          medicion_id: string
          pipeline_version_id: string
          terminado?: string | null
          vigente?: boolean
        }
        Update: {
          creado_en?: string
          error?: string | null
          estado?: Database["vision"]["Enums"]["estado_analisis"]
          id?: string
          iniciado?: string | null
          intento?: number
          medicion_id?: string
          pipeline_version_id?: string
          terminado?: string | null
          vigente?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "analisis_pipeline_version_id_fkey"
            columns: ["pipeline_version_id"]
            isOneToOne: false
            referencedRelation: "pipeline_version"
            referencedColumns: ["id"]
          },
        ]
      }
      caja_detectada: {
        Row: {
          analisis_id: string
          bbox: number[]
          clase_codigo: string | null
          columna: number | null
          confianza: number | null
          decision: Database["vision"]["Enums"]["decision_conjunto"] | null
          distancia: number | null
          entrepano_detectado_id: string | null
          fondo: boolean
          foto_id: string
          id: string
          nivel: number | null
          ocr_texto: string | null
          parado: boolean
          ruta_recorte: string | null
          top_k: Json | null
        }
        Insert: {
          analisis_id: string
          bbox: number[]
          clase_codigo?: string | null
          columna?: number | null
          confianza?: number | null
          decision?: Database["vision"]["Enums"]["decision_conjunto"] | null
          distancia?: number | null
          entrepano_detectado_id?: string | null
          fondo?: boolean
          foto_id: string
          id?: string
          nivel?: number | null
          ocr_texto?: string | null
          parado?: boolean
          ruta_recorte?: string | null
          top_k?: Json | null
        }
        Update: {
          analisis_id?: string
          bbox?: number[]
          clase_codigo?: string | null
          columna?: number | null
          confianza?: number | null
          decision?: Database["vision"]["Enums"]["decision_conjunto"] | null
          distancia?: number | null
          entrepano_detectado_id?: string | null
          fondo?: boolean
          foto_id?: string
          id?: string
          nivel?: number | null
          ocr_texto?: string | null
          parado?: boolean
          ruta_recorte?: string | null
          top_k?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "caja_detectada_analisis_id_fkey"
            columns: ["analisis_id"]
            isOneToOne: false
            referencedRelation: "analisis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caja_detectada_entrepano_detectado_id_fkey"
            columns: ["entrepano_detectado_id"]
            isOneToOne: false
            referencedRelation: "entrepano_detectado"
            referencedColumns: ["id"]
          },
        ]
      }
      entrepano_detectado: {
        Row: {
          analisis_id: string
          arte_riel_id: string | null
          confianza: number | null
          foto_id: string
          homografia: Json | null
          id: string
          planograma_entrepano_id: string | null
          poligono: Json | null
          px_por_cm: number | null
          tipo_riel: string | null
          visible: boolean
        }
        Insert: {
          analisis_id: string
          arte_riel_id?: string | null
          confianza?: number | null
          foto_id: string
          homografia?: Json | null
          id?: string
          planograma_entrepano_id?: string | null
          poligono?: Json | null
          px_por_cm?: number | null
          tipo_riel?: string | null
          visible?: boolean
        }
        Update: {
          analisis_id?: string
          arte_riel_id?: string | null
          confianza?: number | null
          foto_id?: string
          homografia?: Json | null
          id?: string
          planograma_entrepano_id?: string | null
          poligono?: Json | null
          px_por_cm?: number | null
          tipo_riel?: string | null
          visible?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "entrepano_detectado_analisis_id_fkey"
            columns: ["analisis_id"]
            isOneToOne: false
            referencedRelation: "analisis"
            referencedColumns: ["id"]
          },
        ]
      }
      modelo: {
        Row: {
          artefacto_uri: string | null
          componente: Database["vision"]["Enums"]["componente"]
          creado_en: string
          estado: Database["vision"]["Enums"]["estado_modelo"]
          hash: string | null
          id: string
          metricas: Json
          version: string
        }
        Insert: {
          artefacto_uri?: string | null
          componente: Database["vision"]["Enums"]["componente"]
          creado_en?: string
          estado?: Database["vision"]["Enums"]["estado_modelo"]
          hash?: string | null
          id?: string
          metricas?: Json
          version: string
        }
        Update: {
          artefacto_uri?: string | null
          componente?: Database["vision"]["Enums"]["componente"]
          creado_en?: string
          estado?: Database["vision"]["Enums"]["estado_modelo"]
          hash?: string | null
          id?: string
          metricas?: Json
          version?: string
        }
        Relationships: []
      }
      pipeline_modelo: {
        Row: {
          modelo_id: string
          pipeline_version_id: string
        }
        Insert: {
          modelo_id: string
          pipeline_version_id: string
        }
        Update: {
          modelo_id?: string
          pipeline_version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_modelo_modelo_id_fkey"
            columns: ["modelo_id"]
            isOneToOne: false
            referencedRelation: "modelo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pipeline_modelo_pipeline_version_id_fkey"
            columns: ["pipeline_version_id"]
            isOneToOne: false
            referencedRelation: "pipeline_version"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_version: {
        Row: {
          config: Json
          creado_en: string
          id: string
          nombre: string
          umbral_rechazo: number | null
          version_motor_reglas: string
        }
        Insert: {
          config?: Json
          creado_en?: string
          id?: string
          nombre: string
          umbral_rechazo?: number | null
          version_motor_reglas: string
        }
        Update: {
          config?: Json
          creado_en?: string
          id?: string
          nombre?: string
          umbral_rechazo?: number | null
          version_motor_reglas?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      componente:
        | "detector-cajas"
        | "detector-estructura"
        | "embeddings"
        | "ocr"
        | "emparejador-rieles"
      decision_conjunto:
        | "haleon"
        | "otro-haleon"
        | "no-haleon"
        | "no-identificable"
      estado_analisis: "en-cola" | "procesando" | "listo" | "error"
      estado_modelo: "experimental" | "sombra" | "produccion" | "retirado"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  captura: {
    Enums: {
      estado_chequeo: ["ok", "advertencia", "falla", "pendiente"],
      estado_medicion: [
        "borrador",
        "fotos-cargadas",
        "en-analisis",
        "propuesta-lista",
        "en-revision",
        "cerrada",
        "anulada",
      ],
      estado_validacion: ["pendiente", "valida", "advertencia", "rechazada"],
      fuente_cobertura: ["auditor", "modelo"],
      origen_foto: ["app", "whatsapp-documento", "carga-manual"],
      tipo_chequeo: [
        "resolucion",
        "original",
        "fecha",
        "gps",
        "duplicado",
        "riel",
        "angulo",
        "desenfoque",
      ],
      tipo_derivado: ["miniatura", "rectificada", "recorte"],
    },
  },
  core: {
    Enums: {
      estado_pdv: ["activo", "suspendido", "retirado"],
      rol: [
        "auditor-campo",
        "supervisor",
        "analista-haleon",
        "ciencia-datos",
        "admin",
      ],
    },
  },
  evaluacion: {
    Enums: {
      motivo: [
        "cara",
        "apilado-valido",
        "apilado-con-cubo",
        "apilado-sin-cubo",
        "apilado-no-valido",
        "criterio",
        "discrepancia",
        "parado-no-permitido",
        "fondo",
        "intruso",
        "no-identificable",
        "otro-haleon",
        "cubo",
        "exhibidor",
        "fuera-de-entrepano",
      ],
      tipo_diff: [
        "igual",
        "pila-distinta",
        "faltante",
        "sustitucion",
        "desorden",
        "adicional",
        "intruso",
        "hueco",
        "duda",
      ],
      tipo_marca: [
        "riesgo",
        "criterio",
        "supuesto",
        "duda",
        "intruso",
        "no-visible",
        "fuera",
      ],
    },
  },
  historico: {
    Enums: {},
  },
  plan: {
    Enums: {
      categoria: ["diamante", "oro", "plata", "bronce"],
      estado_discrepancia: ["abierta", "confirmada", "descartada"],
      mueble: ["gondola", "multimarca"],
      region: ["costa", "resto"],
      region_planograma: ["costa", "resto", "total"],
      regla_apilado: ["si", "con-cubo", "criterio", "discrepancia", "no"],
      tipo_clase: [
        "producto",
        "cubo",
        "exhibidor",
        "otro-haleon",
        "no-haleon",
        "desconocido",
      ],
      variante_cubo: ["sin-cubo", "cubo-advitabs", "cubo-gripa-max"],
    },
  },
  revision: {
    Enums: {
      campo_correccion: [
        "clase",
        "existe",
        "nivel",
        "fondo",
        "parado",
        "cuenta",
      ],
      estado_alerta: ["pendiente", "confirmada", "es-haleon", "saltada"],
      modo: ["asistida", "ciega"],
      tipo_alerta: ["intruso", "no-identificable"],
    },
  },
  vision: {
    Enums: {
      componente: [
        "detector-cajas",
        "detector-estructura",
        "embeddings",
        "ocr",
        "emparejador-rieles",
      ],
      decision_conjunto: [
        "haleon",
        "otro-haleon",
        "no-haleon",
        "no-identificable",
      ],
      estado_analisis: ["en-cola", "procesando", "listo", "error"],
      estado_modelo: ["experimental", "sombra", "produccion", "retirado"],
    },
  },
} as const
