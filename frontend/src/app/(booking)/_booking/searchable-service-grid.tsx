'use client';

import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useState } from 'react';
import styles from './booking-page.module.css';
import type { SearchableServiceGridProps } from './types/booking-selection.types';

export function SearchableServiceGrid({
  services,
  selectedServiceId,
  bookingPath,
}: SearchableServiceGridProps) {
  const [query, setQuery] = useState('');
  const searchTerm = query.trim().toLowerCase();
  const matches = services.filter((service) => service.name.toLowerCase().includes(searchTerm));

  return (
    <>
      <div className={styles.serviceSearch}>
        <TextInput
          type="search"
          label="Search services"
          value={query}
          onChange={setQuery}
          width="100%"
          hasClear
        />
      </div>
      <p className={matches.length ? 'sr-only' : styles.panelMessage} role="status">
        {matches.length
          ? `${matches.length} ${matches.length === 1 ? 'service' : 'services'} found.`
          : 'No services match your search.'}
      </p>
      {matches.length > 0 && (
        <ul className={styles.serviceGrid}>
          {matches.map((service) => {
            const isSelected = selectedServiceId === service.id;
            return (
              <li key={service.id}>
                <ClickableCard
                  className={`${styles.serviceCard} ${isSelected ? styles.selectedCard : ''}`}
                  href={`${bookingPath}?serviceId=${service.id}`}
                  label={`${service.name}, ${service.durationMinutes} min${isSelected ? ', selected' : ''}`}
                  variant={isSelected ? 'muted' : 'default'}
                >
                  <h3>{service.name}</h3>
                  <span className={styles.cardDetails}>
                    <span>{service.durationMinutes} min</span>
                    {isSelected ? (
                      <span className={styles.selectionLabel}>Selected</span>
                    ) : (
                      <span aria-hidden="true">→</span>
                    )}
                  </span>
                </ClickableCard>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
