import React from 'react';
import { RoleLoginPortal } from '@/components/RoleLoginPortal';

export default function CollegeLoginPage() {
  return (
    <RoleLoginPortal
      role="COLLEGE"
      title="College Administration Login"
      subtitle="Manage your college profile, hostel, offerings from your affiliated university, and incoming student applications."
      defaultEmail="whitehouse@edupool.com"
      defaultPassword={process.env.NODE_ENV === 'development' ? 'whitehouse@123' : ''}
      endpointPath="/auth/login/college"
      dashboardHref="/dashboard/college"
    />
  );
}

