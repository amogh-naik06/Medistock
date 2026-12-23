import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from 'recharts';
import { formatNumber } from '../../utils/formatters';
import EmptyState from '../common/EmptyState';

const COLORS = ['#0284c7', '#0d9488', '#3b82f6', '#14b8a6', '#6366f1', '#0f766e', '#64748b'];

export default function CategoryDistributionChart({ data = [] }) {
  const nonEmpty = (data || []).filter((d) => Number(d.stock_quantity) > 0);

  if (nonEmpty.length === 0) {
    return (
      <EmptyState
        title="No category stock data"
        description="Add medicine batches to view inventory distribution across categories."
      />
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={nonEmpty}
            dataKey="stock_quantity"
            nameKey="name"
            cx="50%"
            cy="46%"
            innerRadius={52}
            outerRadius={82}
            paddingAngle={3}
          >
            {nonEmpty.map((entry, idx) => (
              <Cell key={entry.id || entry.name} fill={COLORS[idx % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: '#ffffff',
              borderColor: '#cbd5e1',
              borderRadius: '10px',
              fontSize: '12px',
            }}
            formatter={(val) => [`${formatNumber(val)} units`, 'Sellable Stock']}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
