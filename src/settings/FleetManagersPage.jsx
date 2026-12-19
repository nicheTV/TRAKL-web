import { useReducer, useState } from 'react';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import {
  Alert,
  Button,
  Checkbox,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useAsyncTask, useCatch } from '../reactHelper';
import PageLayout from '../common/components/PageLayout';
import fetchOrThrow from '../common/util/fetchOrThrow';
import useSettingsStyles from './common/useSettingsStyles';
import SettingsMenu from './components/SettingsMenu';

const createInvitationUrl = (token) => {
  const url = new URL(document.baseURI);
  url.pathname = `${url.pathname.replace(/\/$/, '')}/accept-invitation`;
  url.search = new URLSearchParams({ invite: token }).toString();
  return url.toString();
};

const FleetManagersPage = () => {
  const { classes } = useSettingsStyles();
  const [reloadKey, reload] = useReducer((key) => key + 1, 0);
  const [access, setAccess] = useState('loading');
  const [managers, setManagers] = useState([]);
  const [email, setEmail] = useState('');
  const [operatorAdminEnabled, setOperatorAdminEnabled] = useState(false);
  const [vehicleCommandEnabled, setVehicleCommandEnabled] = useState(false);
  const [invitation, setInvitation] = useState(null);
  const [saving, setSaving] = useState(false);
  const [permissionTarget, setPermissionTarget] = useState(null);
  const [reason, setReason] = useState('');

  useAsyncTask(
    async ({ signal }) => {
      const contextResponse = await fetch('api/trakl/context', { signal });
      if (!contextResponse.ok) {
        setAccess('denied');
        return;
      }

      const context = await contextResponse.json();
      if (context.customerType !== 'FLEET' || context.role !== 'FLEET_OWNER') {
        setAccess('denied');
        return;
      }

      setAccess('owner');
      const response = await fetchOrThrow('api/trakl/fleet/managers', { signal });
      setManagers(await response.json());
    },
    [reloadKey],
  );

  const handleInvite = useCatch(async () => {
    setSaving(true);
    try {
      const response = await fetchOrThrow('api/trakl/fleet/managers/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, operatorAdminEnabled, vehicleCommandEnabled }),
      });
      const created = await response.json();
      setInvitation({ ...created, url: createInvitationUrl(created.token) });
      setEmail('');
      setOperatorAdminEnabled(false);
      setVehicleCommandEnabled(false);
      reload();
    } finally {
      setSaving(false);
    }
  });

  const handleCopyInvitation = useCatch(async () => {
    await navigator.clipboard.writeText(invitation.url);
  });

  const openPermissionDialog = (manager, capability, enabled) => {
    setPermissionTarget({ manager, capability, enabled });
    setReason('');
  };

  const closePermissionDialog = () => {
    if (!saving) {
      setPermissionTarget(null);
      setReason('');
    }
  };

  const permissionLabel = permissionTarget?.capability === 'operator-administration'
    ? 'operator-administration'
    : 'vehicle-command';

  const handleSavePermission = useCatch(async () => {
    if (!permissionTarget || !reason.trim()) {
      return;
    }

    setSaving(true);
    try {
      const { membershipId } = permissionTarget.manager;
      const { capability } = permissionTarget;
      const permissionUrl = `api/trakl/fleet/managers/${membershipId}/${capability}`;
      await fetchOrThrow(permissionUrl, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: permissionTarget.enabled, reason: reason.trim() }),
        },
      );
      setPermissionTarget(null);
      setReason('');
      reload();
    } finally {
      setSaving(false);
    }
  });

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'Fleet management']}>
      <Container maxWidth="md" sx={{ py: 3 }}>
        {access === 'loading' && <Typography>Loading fleet management…</Typography>}
        {access === 'denied' && (
          <Alert severity="error">This area is available only to the fleet owner.</Alert>
        )}
        {access === 'owner' && (
          <Stack spacing={3}>
            <Typography variant="h5">Fleet managers</Typography>
            <Alert severity="warning">
              Vehicle-command authority is separate from operator administration. Granting it
              records the owner’s delegation, but TRAKL command dispatch remains disabled until
              vehicle-safety and hardware checks are activated.
            </Alert>

            <Stack spacing={2}>
              <Typography variant="h6">Invite a manager</Typography>
              <TextField
                type="email"
                label="Manager email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                fullWidth
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={operatorAdminEnabled}
                    onChange={(event) => setOperatorAdminEnabled(event.target.checked)}
                  />
                }
                label="Allow this manager to invite and remove fleet operators"
              />
              <Typography variant="body2" color="text.secondary">
                This delegation does not activate the fleet operator service. Operator
                invitations remain subject to TRAKL enablement and an active service entitlement.
              </Typography>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={vehicleCommandEnabled}
                    onChange={(event) => setVehicleCommandEnabled(event.target.checked)}
                  />
                }
                label="Allow this manager to issue authorized vehicle commands"
              />
              <Button
                variant="contained"
                onClick={handleInvite}
                disabled={saving || !email.trim()}
              >
                Create invitation
              </Button>
            </Stack>

            {invitation && (
              <Alert
                severity="success"
                action={
                  <Button onClick={handleCopyInvitation} startIcon={<ContentCopyIcon />}>
                    Copy
                  </Button>
                }
              >
                Invitation created for {invitation.email}. Expires{' '}
                {new Date(invitation.expiresAt).toLocaleString()}.
                <TextField
                  value={invitation.url}
                  fullWidth
                  size="small"
                  margin="normal"
                  InputProps={{ readOnly: true }}
                />
              </Alert>
            )}

            <Stack spacing={1}>
              <Typography variant="h6">Current managers</Typography>
              {managers.length === 0 ? (
                <Typography color="text.secondary">No active managers.</Typography>
              ) : (
                <Table className={classes.table}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Manager</TableCell>
                      <TableCell>Email</TableCell>
                      <TableCell>Operator administration</TableCell>
                      <TableCell>Vehicle-command authority</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {managers.map((manager) => (
                      <TableRow key={manager.membershipId}>
                        <TableCell>{manager.name}</TableCell>
                        <TableCell>{manager.email}</TableCell>
                        <TableCell>
                          <Switch
                            checked={manager.operatorAdministrationEnabled}
                            onChange={(event) =>
                              openPermissionDialog(
                                manager, 'operator-administration', event.target.checked,
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={manager.vehicleCommandEnabled}
                            onChange={(event) =>
                              openPermissionDialog(
                                manager, 'vehicle-command', event.target.checked,
                              )
                            }
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Stack>
          </Stack>
        )}
      </Container>

      <Dialog
        open={Boolean(permissionTarget)}
        onClose={closePermissionDialog}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {permissionTarget?.enabled
            ? `Grant ${permissionLabel} authority`
            : `Revoke ${permissionLabel} authority`}
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>
            {permissionTarget?.manager.name} — {permissionTarget?.manager.email}
          </Typography>
          <TextField
            label="Reason for this permission change"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            fullWidth
            multiline
            minRows={2}
            inputProps={{ maxLength: 1000 }}
            required
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closePermissionDialog} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={handleSavePermission}
            disabled={saving || !reason.trim()}
            variant="contained"
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </PageLayout>
  );
};

export default FleetManagersPage;
