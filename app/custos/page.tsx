import CustosDashboard from '@/components/Custos/CustosDashboard';

export default function CustosPage() {
  return <CustosDashboard persistente={Boolean(process.env.DATABASE_URL)} />;
}
