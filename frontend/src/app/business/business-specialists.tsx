import { getBusinessSpecialists } from '@/lib/business-specialists';
import styles from './business-bookings.module.css';
import { DeactivateSpecialistForm } from './deactivate-specialist-form';
import { SpecialistForm } from './specialist-form';

export async function BusinessSpecialists() {
  const specialists = await getBusinessSpecialists();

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
                <table className={styles.table} aria-labelledby="business-specialists-title">
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Status</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {specialists.map((specialist) => (
                      <tr key={specialist.id}>
                        <th scope="row">{specialist.name}</th>
                        <td>{specialist.isActive ? 'Active' : 'Inactive'}</td>
                        <td>
                          <div className={styles.specialistActions}>
                            <SpecialistForm specialist={specialist} />
                            {specialist.isActive && (
                              <DeactivateSpecialistForm specialistId={specialist.id} />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
