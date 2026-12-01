import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@astryxdesign/core/Table';
import { getBusinessSchedule } from '../_schedule/business-schedule.api';
import { getBusinessServices } from './business-services.api';
import styles from '../dashboard.module.css';
import { ServiceCreateForm } from './service-create-form';
import { ServiceEditForm } from './service-edit-form';

export async function BusinessServices() {
  const [services, schedule] = await Promise.all([getBusinessServices(), getBusinessSchedule()]);
  const specialists = schedule?.specialists.filter(({ isActive }) => isActive) ?? null;

  return (
    <>
      <h1 id="business-services-title">Services</h1>
      <section className={styles.services} aria-labelledby="business-services-title">
        {specialists === null ? (
          <p role="status">Specialists are unavailable. Refresh the page to create a service.</p>
        ) : specialists.length === 0 ? (
          <p>An active specialist is required to create a service.</p>
        ) : (
          <ServiceCreateForm specialists={specialists} />
        )}
        {services === null ? (
          <p role="status">Services are unavailable. Refresh the page to try again.</p>
        ) : services.length === 0 ? (
          <p>No services yet.</p>
        ) : (
          <div className={styles.tableScroll}>
            <Table className={styles.table} aria-labelledby="business-services-title">
              <TableHeader>
                <TableRow>
                  <TableHeaderCell scope="col">Name</TableHeaderCell>
                  <TableHeaderCell scope="col">Duration</TableHeaderCell>
                  <TableHeaderCell scope="col">Status</TableHeaderCell>
                  <TableHeaderCell scope="col">Assigned specialists</TableHeaderCell>
                  <TableHeaderCell scope="col">Actions</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {services.map((service) => (
                  <TableRow key={service.id}>
                    <TableHeaderCell scope="row">{service.name}</TableHeaderCell>
                    <TableCell>{service.durationMinutes} min</TableCell>
                    <TableCell>{service.isActive ? 'Active' : 'Inactive'}</TableCell>
                    <TableCell>
                      {service.specialists.length
                        ? service.specialists
                            .map(({ name, isActive }) => (isActive ? name : `${name} (inactive)`))
                            .join(', ')
                        : 'Unassigned'}
                    </TableCell>
                    <TableCell>
                      <ServiceEditForm service={service} specialists={specialists} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </>
  );
}
