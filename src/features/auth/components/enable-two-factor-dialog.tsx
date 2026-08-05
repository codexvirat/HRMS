'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import QRCode from 'qrcode';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authClient } from '@/lib/auth-client';

type Step = 'password' | 'verify' | 'done';

export function EnableTwoFactorDialog({ trigger }: { trigger: React.ReactElement }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('password');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function reset() {
    setStep('password');
    setPassword('');
    setCode('');
    setQrDataUrl(null);
    setBackupCodes([]);
    setError(null);
  }

  async function handleEnable() {
    setError(null);
    setPending(true);
    const { data, error: enableError } = await authClient.twoFactor.enable({ password });
    setPending(false);

    if (enableError || !data) {
      setError(enableError?.message ?? 'Incorrect password.');
      return;
    }

    setBackupCodes(data.backupCodes);
    setQrDataUrl(await QRCode.toDataURL(data.totpURI));
    setStep('verify');
  }

  async function handleVerify() {
    setError(null);
    setPending(true);
    const { error: verifyError } = await authClient.twoFactor.verifyTotp({ code });
    setPending(false);

    if (verifyError) {
      setError(verifyError.message ?? 'Invalid code. Please try again.');
      return;
    }

    setStep('done');
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Enable two-factor authentication</DialogTitle>
          <DialogDescription>
            Add an extra layer of security to your account using an authenticator app.
          </DialogDescription>
        </DialogHeader>

        {step === 'password' && (
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="2fa-password">Confirm your password</Label>
              <Input
                id="2fa-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <p className="text-destructive text-sm">{error}</p>}
            <DialogFooter>
              <Button onClick={handleEnable} disabled={pending || !password} className="w-full">
                {pending ? 'Continuing...' : 'Continue'}
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === 'verify' && (
          <div className="grid gap-4">
            {qrDataUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt="Scan with your authenticator app"
                className="mx-auto size-48"
              />
            )}
            {backupCodes.length > 0 && (
              <div className="bg-muted rounded-md p-3 text-xs">
                <p className="mb-2 font-medium">Save these backup codes somewhere safe:</p>
                <div className="grid grid-cols-2 gap-1 font-mono">
                  {backupCodes.map((c) => (
                    <span key={c}>{c}</span>
                  ))}
                </div>
              </div>
            )}
            <div className="grid gap-1.5">
              <Label htmlFor="2fa-code">Enter the 6-digit code to confirm</Label>
              <Input
                id="2fa-code"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            {error && <p className="text-destructive text-sm">{error}</p>}
            <DialogFooter>
              <Button
                onClick={handleVerify}
                disabled={pending || code.length !== 6}
                className="w-full"
              >
                {pending ? 'Verifying...' : 'Verify and enable'}
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === 'done' && (
          <div className="text-center">
            <p className="font-medium">Two-factor authentication is enabled.</p>
            <DialogFooter className="mt-4">
              <Button onClick={() => setOpen(false)} className="w-full">
                Done
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
