import React from 'react';
import { RoleLoginPortal } from '@/components/RoleLoginPortal';

export default function UniversityLoginPage() {
  return (
    <RoleLoginPortal
      role="UNIVERSITY"
      title="University Registrar Login"
      subtitle="Manage university profile, academic programs, Yearly/Semester syllabuses, CSV bulk imports, and affiliated colleges."
      defaultEmail="tu@edupool.com"
      defaultPassword={process.env.NODE_ENV === 'development' ? 'tu@123' : ''}
      endpointPath="/auth/login/university"
      dashboardHref="/dashboard/university"
    />
  );
}

