import React, { useState } from 'react';
import { CreditCard, Shield, Trash2, Zap } from 'lucide-react';
import { InputField, TextareaField, SelectField } from './ui/Field';
import { Button } from './ui/Button';
import { SelectableChip } from './ui/SelectableChip';
import { CheckboxField, RadioField } from './ui/Checkbox';
import { Badge, ReadonlyDataBox } from './ui/Badge';

export function StyleGuidePreview() {
  const [inputValue, setInputValue] = useState('');
  const [selectValue, setSelectValue] = useState('op1');
  const [chipSelected, setChipSelected] = useState(false);
  const [isChecked, setIsChecked] = useState(true);
  const [radioSelected, setRadioSelected] = useState('opt1');

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8 bg-white my-8 rounded-2xl shadow-sm border border-[#E2E8F0]">
      <div className="border-b border-[#E2E8F0] pb-4">
        <h1 className="text-xl font-bold text-[#0F172A]">TecRuta Design System · Vista Previa Parte 1</h1>
        <p className="text-sm text-[#64748B] mt-1">
          Componentes unificados: campos editables vs. elementos no editables, botones, chips y casillas.
        </p>
      </div>

      {/* 1. EDITABLE FIELDS */}
      <section className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#0752CE]">
          1. Elementos Editables (Fondo blanco, borde gris medio visible, hover azul, focus ring)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <InputField
            label="Nombre del cliente"
            placeholder="Ej. Distribuciones SAC"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            required
            hint="Escribe el nombre o razón social"
          />
          <SelectField
            label="Condición de pago"
            value={selectValue}
            onChange={(e) => setSelectValue(e.target.value)}
          >
            <option value="op1">Contado</option>
            <option value="op2">Crédito 30 días</option>
            <option value="op3">Contraentrega</option>
          </SelectField>
        </div>
        <TextareaField
          label="Observaciones de entrega"
          placeholder="Instrucciones adicionales para el delivery..."
          hint="Máximo 300 caracteres"
        />
      </section>

      {/* 2. NON-EDITABLE DATA */}
      <section className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#0752CE]">
          2. Elementos No Editables (Texto plano / fondo gris suave sin borde de campo)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <ReadonlyDataBox label="Serie / Correlativo" value="NV01-00000001" />
          <ReadonlyDataBox label="Subtotal" value="S/ 250.00" />
          <ReadonlyDataBox
            label="Estado actual"
            value={<Badge variant="success">Pagado completo</Badge>}
          />
        </div>
      </section>

      {/* 3. BUTTONS */}
      <section className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#0752CE]">
          3. Botones (Principal, Secundario, Peligro, Deshabilitado - mín. 44px)
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" leftIcon={<Zap className="w-4 h-4" />}>
            Descargar PDF
          </Button>
          <Button variant="secondary">Emitir Nota</Button>
          <Button variant="danger" leftIcon={<Trash2 className="w-4 h-4" />}>
            Eliminar
          </Button>
          <Button variant="primary" disabled>
            Deshabilitado
          </Button>
        </div>
      </section>

      {/* 4. SELECTABLE CHIPS */}
      <section className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#0752CE]">
          4. Chips y Tarjetas Seleccionables
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SelectableChip
            selected={chipSelected}
            onClick={() => setChipSelected(!chipSelected)}
            title="Yape / Plin"
            subtitle="Transferencia instantánea"
            icon={<CreditCard className="w-5 h-5" />}
            badge={<Badge variant="primary">Popular</Badge>}
          />
          <SelectableChip
            selected={!chipSelected}
            onClick={() => setChipSelected(!chipSelected)}
            title="Efectivo contra entrega"
            subtitle="Pago en físico al recibir"
            icon={<Shield className="w-5 h-5" />}
          />
        </div>
      </section>

      {/* 5. CHECKBOXES AND RADIOS */}
      <section className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#0752CE]">
          5. Casillas y Radios (mín. 22px con check azul)
        </h2>
        <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-[#E2E8F0]">
          <CheckboxField
            checked={isChecked}
            onChange={setIsChecked}
            label="Incluir desglose de IGV (18%) en la nota"
            description="Calcula automáticamente la operación gravada y el impuesto"
          />
          <RadioField
            name="demo-radio"
            checked={radioSelected === 'opt1'}
            onChange={() => setRadioSelected('opt1')}
            label="Modo de pago automático por ítem"
            description="Sincroniza el monto total cobrado con el primer método seleccionado"
          />
          <RadioField
            name="demo-radio"
            checked={radioSelected === 'opt2'}
            onChange={() => setRadioSelected('opt2')}
            label="Pago dividido personalizado"
            description="Permite repartir el pago entre múltiples métodos"
          />
        </div>
      </section>
    </div>
  );
}
