import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@astryxdesign/core/Table';
import { getBusinessServices } from '../_services/business-services.api';
import { getBusinessSpecialists } from './business-specialists.api';
import styles from '../dashboard.module.css';
import { DeactivateSpecialistForm } from './deactivate-specialist-form';
import { SpecialistForm } from './specialist-form';

export async function BusinessSpecialists() {
  const [specialists, services] = await Promise.all([
    getBusinessSpecialists(),
    getBusinessServices(),
  ]);
  const servicesBySpecialist = new Map<string, string[]>();

  for (const service of services ?? []) {
    const label = service.isActive ? service.name : `${service.name} (inactive)`;
    for (const { id } of service.specialists) {
      const labels = servicesBySpecialist.get(id) ?? [];
      labels.push(label);
      servicesBySpecialist.set(id, labels);
    }
  }

  return (
    <>
      <h1 id="business-specialists-title">Specialists</h1>
      <section className={styles.services} aria-labelledby="business-specialists-title">
        {specialists === null ? (
          <p role="status">Specialists are unavailable. Refresh the page to try again.</p>
        ) : (
          <>
            <SpecialistForm />
            {specialists.length === 0 ? (
              <p>No specialists yet.</p>
            ) : (
              <div className={styles.tableScroll}>
                <Table className={styles.table} aria-labelledby="business-specialists-title">
                  <TableHeader>
                    <TableRow>
                      <TableHeaderCell scope="col">Name</TableHeaderCell>
                      <TableHeaderCell scope="col">Status</TableHeaderCell>
                      <TableHeaderCell scope="col">Assigned services</TableHeaderCell>
                      <TableHeaderCell scope="col">Actions</TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {specialists.map((specialist) => (
                      <TableRow key={specialist.id}>
                        <TableHeaderCell scope="row">{specialist.name}</TableHeaderCell>
                        <TableCell>{specialist.isActive ? 'Active' : 'Inactive'}</TableCell>
                        <TableCell>
                          {services === null
                            ? 'Unavailable'
                            : (servicesBySpecialist.get(specialist.id)?.join(', ') ?? 'Unassigned')}
                        </TableCell>
                        <TableCell>
                          <div className={styles.specialistActions}>
                            <SpecialistForm specialist={specialist} />
                            {specialist.isActive && (
                              <DeactivateSpecialistForm specialistId={specialist.id} />
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
