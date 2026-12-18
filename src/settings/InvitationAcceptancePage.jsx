import { useState } from 'react';
import { Alert, Button, Container, Stack, Typography } from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCatch } from '../reactHelper';
import PageLayout from '../common/components/PageLayout';
import fetchOrThrow from '../common/util/fetchOrThrow';
import SettingsMenu from './components/SettingsMenu';

const InvitationAcceptancePage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('invite');
  const [accepted, setAccepted] = useState(false);

  const handleAccept = useCatch(async () => {
    await fetchOrThrow('api/trakl/invitations/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    setAccepted(true);
  });

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'TRAKL invitation']}>
      <Container maxWidth="sm" sx={{ py: 4 }}>
        <Stack spacing={2}>
          <Typography variant="h5">TRAKL invitation</Typography>
          {!token && <Alert severity="error">This invitation link is missing its token.</Alert>}
          {token && !accepted && (
            <>
              <Typography>Accept this invitation to join the TRAKL customer account.</Typography>
              <Button variant="contained" onClick={handleAccept}>
                Accept invitation
              </Button>
            </>
          )}
          {accepted && (
            <Alert severity="success">
              Invitation accepted. Your TRAKL access is now active.
            </Alert>
          )}
          {accepted && <Button onClick={() => navigate('/')}>Continue</Button>}
        </Stack>
      </Container>
    </PageLayout>
  );
};

export default InvitationAcceptancePage;
