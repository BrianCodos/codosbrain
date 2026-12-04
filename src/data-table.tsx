import {InputControl} from './form-controls.tsx';
import { useId, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, SlidersHorizontal } from 'lucide-react';
import { Button } from './ui.tsx';

type Value = string | number | bigint;
export interface TableColumn<T> {
  key: string; header: ReactNode; label?: string;
  align?: 'left' | 'center' | 'right';
  headerClassName?: string; cellClassName?: string;
  sortable?: boolean; filterContent?: ReactNode;
  value?: (row: T) => Value;
  /** End of an interval; date filtering uses overlap, not just its starting date. */
  endValue?: (row: T) => string;
  filter?: 'text' | 'number' | 'date';
  render: (row: T, index: number) => ReactNode;
}
export interface TableProps<T> {
  label?: string; columns: TableColumn<T>[]; data: T[];
  rowKey: (row: T, index: number) => string;
  rowClassName?: (row: T, index: number) => string;
  onRowClick?: (row: T) => void;
  sortField?: string | null; sortDirection?: 'asc' | 'desc' | null;
  onSort?: (key: string) => void; className?: string;
  emptyMessage?: string;
  summary?: (visibleRows: T[]) => ReactNode;
}
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim();
/** Base for both flat tables and editors with grouped/expanded rows. */
export function TableFrame({ label, columnKeys, children, toolbar, className = '', minWidth }: {
  label: string; columnKeys: string[]; children: ReactNode; toolbar?: ReactNode; className?: string; minWidth?: number;
}) {
  return <div className={`ui-data-table ${className}`}>{toolbar}
    <div className="ui-table-scroll" tabIndex={0} role="region" aria-label={`Tabla ${label}`}>
      <table aria-label={label} style={{ minWidth: `${minWidth ?? Math.max(520, columnKeys.length * 148)}px` }}>
        <colgroup>{columnKeys.map(key => <col key={key} style={key === 'actions' ? { width: 'var(--table-actions-width, 104px)' } : undefined} />)}</colgroup>
        {children}
      </table>
    </div>
  </div>;
}
// Decimal comparison without Number rounding, including amounts beyond MAX_SAFE_INTEGER.
function decimal(value: string): [bigint, number] | null {
  if (!/^-?\d+(?:\.\d+)?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  return [BigInt(whole + fraction), fraction.length];
}
function compare(a: Value, b: Value, numeric = false) {
  if (numeric || typeof a !== 'string' || typeof b !== 'string') {
    const left = decimal(String(a)), right = decimal(String(b));
    if (left && right) {
      const scale = Math.max(left[1], right[1]);
      const x = left[0] * 10n ** BigInt(scale - left[1]), y = right[0] * 10n ** BigInt(scale - right[1]);
      return x < y ? -1 : x > y ? 1 : 0;
    }
  }
  return String(a).localeCompare(String(b), 'es', { numeric: true, sensitivity: 'base' });
}

/** Shared table: controlled legacy sorting or local typed sorting; filters never mutate source data. */
export function Table<T>({ label = 'Datos', columns, data, rowKey, rowClassName, onRowClick,
  sortField, sortDirection, onSort, className = '', summary, emptyMessage = 'No hay datos para mostrar.' }: TableProps<T>) {
  const id = useId();
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<Record<string, [string, string]>>({});
  const [sort, setSort] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  const field = onSort ? sortField : sort?.key, direction = onSort ? sortDirection : sort?.direction;
  const filterable = columns.some(column => column.filter && column.value);
  const active = columns.filter(column => filters[column.key]?.some(Boolean)).length;
  const filtered = data.filter(row => columns.every(column => {
    const [from = '', to = ''] = filters[column.key] ?? [];
    if (!column.filter || !column.value || (!from && !to)) return true;
    const value = column.value(row);
    if (column.filter === 'text') return normalize(String(value)).includes(normalize(from));
    if (column.filter === 'number' && ((from && !decimal(from)) || (to && !decimal(to)))) return false;
    return (!from || compare(column.endValue?.(row) ?? value, from, column.filter === 'number') >= 0)
      && (!to || compare(value, to, column.filter === 'number') <= 0);
  }));
  const sortColumn = columns.find(column => column.key === field);
  const rows = !onSort && sortColumn?.value && direction
    ? [...filtered].sort((a, b) => compare(sortColumn.value!(a), sortColumn.value!(b), sortColumn.filter === 'number') * (direction === 'asc' ? 1 : -1)) : filtered;
  const setFilter = (key: string, index: 0 | 1, value: string) => setFilters(previous => {
    const pair: [string, string] = [...(previous[key] ?? ['', ''])]; pair[index] = value;
    return { ...previous, [key]: pair };
  });
  return <TableFrame label={label} columnKeys={columns.map(column => column.key)} className={className} toolbar={<>
    {summary?.(rows)}
    {filterable && <div className="ui-table-toolbar">
      <span role="status" aria-label={`Resultados de ${label}`}>{rows.length} de {data.length} registros{active > 0 ? ` · ${active} filtros activos` : ''}</span>
      <div>{active > 0 && <Button variant="ghost" size="sm" onClick={() => setFilters({})}>Limpiar filtros</Button>}
        <Button variant="secondary" size="sm" icon={<SlidersHorizontal size={15} />} aria-expanded={showFilters} aria-controls={id} onClick={() => setShowFilters(value => !value)}>Filtrar columnas</Button></div>
    </div>}
    </>}>
        <thead><tr>{columns.map(column => {
          const sortable = column.sortable !== false && (column.value || (column.sortable && onSort));
          const Icon = field !== column.key ? ArrowUpDown : direction === 'asc' ? ArrowUp : ArrowDown;
          return <th key={column.key} scope="col" data-align={column.align} className={column.headerClassName}
            aria-sort={sortable ? field === column.key ? direction === 'desc' ? 'descending' : 'ascending' : 'none' : undefined}>
            <div className="ui-table-heading">{sortable ? <Button variant="ghost" size="sm" aria-label={`Ordenar por ${column.label ?? column.header}`} onClick={() => onSort ? onSort(column.key) : setSort({ key: column.key, direction: field === column.key && direction === 'asc' ? 'desc' : 'asc' })}>{column.header}<Icon size={13} aria-hidden="true" /></Button> : column.header}{column.filterContent}</div>
          </th>;
        })}</tr>
        {filterable && <tr id={id} hidden={!showFilters} className="ui-table-filters">{columns.map(column => {
          const name = column.label ?? String(column.header);
          return <td key={column.key}>{column.filter && column.value && <div>
            {column.filter === 'text' ? <InputControl type="search" aria-label={`Filtrar ${name}`} placeholder="Filtrar…" value={filters[column.key]?.[0] ?? ''} onChange={event => setFilter(column.key, 0, event.target.value)} />
              : ([0, 1] as const).map(index => <InputControl key={index} type={column.filter === 'date' ? 'date' : 'text'} inputMode={column.filter === 'number' ? 'decimal' : undefined}
                aria-label={`${name} ${column.filter === 'date' ? index ? 'hasta' : 'desde' : index ? 'máximo' : 'mínimo'}`}
                placeholder={index ? 'Máximo' : 'Mínimo'} value={filters[column.key]?.[index] ?? ''}
                onChange={event => setFilter(column.key, index, event.target.value)} />)}
          </div>}</td>;
        })}</tr>}
        </thead>
        <tbody>{rows.map((row, index) => <tr key={rowKey(row, index)} className={rowClassName?.(row, index)}
          onClick={onRowClick ? event => { if (!(event.target as HTMLElement).closest('button,a,input,select,summary')) onRowClick(row); } : undefined}
          tabIndex={onRowClick ? 0 : undefined} onKeyDown={onRowClick ? event => { if (event.target === event.currentTarget && event.key === 'Enter') onRowClick(row); } : undefined}>
          {columns.map(column => <td key={column.key} data-align={column.align} className={column.cellClassName}>{column.render(row, index)}</td>)}
        </tr>)}{!rows.length && <tr><td colSpan={columns.length} className="ui-table-empty">{active ? 'No hay resultados para estos filtros.' : emptyMessage}</td></tr>}</tbody>
  </TableFrame>;
}
