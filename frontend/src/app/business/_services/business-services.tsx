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
            <table className={styles.table} aria-labelledby="business-services-title">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Duration</th>
                  <th scope="col">Status</th>
                  <th scope="col">Assigned specialists</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {services.map((service) => (
                  <tr key={service.id}>
                    <th scope="row">{service.name}</th>
                    <td>{service.durationMinutes} min</td>
                    <td>{service.isActive ? 'Active' : 'Inactive'}</td>
                    <td>
                      {service.specialists.length
                        ? service.specialists
                            .map(({ name, isActive }) => (isActive ? name : `${name} (inactive)`))
                            .join(', ')
                        : 'Unassigned'}
                    </td>
                    <td>
                      <ServiceEditForm service={service} specialists={specialists} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
