import { useState } from 'react';
import { useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext';
import { apiRequest } from '@/lib/queryClient';
import { Navbar } from '@/components/navbar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { openCheckout } from '@/lib/paddle';
import {
    User, CreditCard, Shield, Trash2, ExternalLink,
    Crown, Zap, ArrowUpRight, Loader2
} from 'lucide-react';
import {
    AlertDialog, AlertDialogAction, AlertDialogCancel,
    AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
    AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { format } from 'date-fns';

interface SubscriptionInfo {
    tier: string;
    status: string;
    currentPeriodEnd: string | null;
    paddleCustomerId: string | null;
}

interface ProfileInfo {
    email: string;
    fullName: string | null;
    avatarUrl: string | null;
    createdAt: string;
}

const tierLabels: Record<string, { label: string; color: string; icon: typeof Crown }> = {
    free: { label: 'Free', color: 'bg-gray-100 text-gray-700', icon: Zap },
    starter: { label: 'Starter', color: 'bg-gradient-to-r from-blue-500 to-purple-500 text-white', icon: Crown },
    pro: { label: 'Pro', color: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white', icon: Crown },
};

export default function Settings() {
    const [, navigate] = useLocation();
    const { user, signOut } = useSupabaseAuth();
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const [fullName, setFullName] = useState('');
    const [isEditingName, setIsEditingName] = useState(false);

    const { data: subscription, isLoading: subLoading } = useQuery<SubscriptionInfo>({
        queryKey: ['/api/subscription/status'],
        enabled: !!user,
    });

    const { data: profile, isLoading: profileLoading } = useQuery<ProfileInfo>({
        queryKey: ['/api/account/profile'],
        enabled: !!user,
        select: (data: any) => data?.profile || data,
    });

    const updateProfileMutation = useMutation({
        mutationFn: async (data: { fullName: string }) => {
            const res = await apiRequest('PATCH', '/api/account/profile', data);
            return res.json();
        },
        onSuccess: () => {
            toast({ title: 'Profile updated', description: 'Your name has been saved.' });
            queryClient.invalidateQueries({ queryKey: ['/api/account/profile'] });
            setIsEditingName(false);
        },
        onError: () => {
            toast({ title: 'Error', description: 'Failed to update profile.', variant: 'destructive' });
        },
    });

    const deleteAccountMutation = useMutation({
        mutationFn: async () => {
            const res = await apiRequest('DELETE', '/api/account');
            return res.json();
        },
        onSuccess: async () => {
            toast({ title: 'Account deleted', description: 'Your account has been permanently deleted.' });
            await signOut();
            navigate('/');
        },
        onError: () => {
            toast({ title: 'Error', description: 'Failed to delete account. Please contact support.', variant: 'destructive' });
        },
    });

    if (!user) {
        navigate('/signup');
        return null;
    }

    const tier = subscription?.tier || 'free';
    const tierInfo = tierLabels[tier] || tierLabels.free;
    const TierIcon = tierInfo.icon;
    const isPaid = tier !== 'free';

    const handleUpgrade = () => {
        navigate('/pricing');
    };

    const handleManageBilling = async () => {
        if (subscription?.paddleCustomerId) {
            // Open Paddle customer portal
            try {
                const res = await apiRequest('POST', '/api/billing/portal');
                const data = await res.json();
                if (data.url) {
                    window.open(data.url, '_blank');
                }
            } catch {
                toast({ title: 'Error', description: 'Unable to open billing portal. Please try again.', variant: 'destructive' });
            }
        } else {
            navigate('/pricing');
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
            <Navbar />
            <div className="max-w-3xl mx-auto px-4 pt-24 pb-16">
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
                    <p className="text-gray-600 mt-1">Manage your account and subscription</p>
                </div>

                {/* Profile Section */}
                <Card className="mb-6">
                    <CardHeader>
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-indigo-100 text-indigo-600 rounded-full">
                                <User className="w-5 h-5" />
                            </div>
                            <div>
                                <CardTitle className="text-lg">Profile</CardTitle>
                                <CardDescription>Your personal information</CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div>
                            <label className="text-sm font-medium text-gray-700 block mb-1">Email</label>
                            <div className="flex items-center gap-2">
                                <Input value={user.email || ''} disabled className="bg-gray-50" />
                                <Badge variant="outline" className="whitespace-nowrap">
                                    <Shield className="w-3 h-3 mr-1" />
                                    Verified
                                </Badge>
                            </div>
                            <p className="text-xs text-gray-500 mt-1">Your email is managed through Supabase authentication</p>
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-700 block mb-1">Full Name</label>
                            {isEditingName ? (
                                <div className="flex items-center gap-2">
                                    <Input
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        placeholder="Enter your name"
                                    />
                                    <Button
                                        size="sm"
                                        onClick={() => updateProfileMutation.mutate({ fullName })}
                                        disabled={updateProfileMutation.isPending}
                                    >
                                        {updateProfileMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => setIsEditingName(false)}>
                                        Cancel
                                    </Button>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <Input
                                        value={profileLoading ? 'Loading...' : (profile?.fullName || '')}
                                        disabled
                                        className="bg-gray-50"
                                        placeholder="Not set"
                                    />
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                            setFullName(profile?.fullName || '');
                                            setIsEditingName(true);
                                        }}
                                    >
                                        Edit
                                    </Button>
                                </div>
                            )}
                        </div>

                        {profile?.createdAt && (
                            <p className="text-xs text-gray-500">
                                Member since {format(new Date(profile.createdAt), 'MMMM yyyy')}
                            </p>
                        )}
                    </CardContent>
                </Card>

                {/* Subscription Section */}
                <Card className="mb-6">
                    <CardHeader>
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-purple-100 text-purple-600 rounded-full">
                                <CreditCard className="w-5 h-5" />
                            </div>
                            <div>
                                <CardTitle className="text-lg">Subscription</CardTitle>
                                <CardDescription>Manage your plan and billing</CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {subLoading ? (
                            <div className="flex items-center justify-center py-8">
                                <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                    <div className="flex items-center gap-3">
                                        <div className={`px-3 py-1.5 rounded-full text-sm font-semibold ${tierInfo.color}`}>
                                            <TierIcon className="w-4 h-4 inline mr-1" />
                                            {tierInfo.label}
                                        </div>
                                        {subscription?.status && subscription.status !== 'active' && (
                                            <Badge variant="destructive" className="capitalize">{subscription.status.replace('_', ' ')}</Badge>
                                        )}
                                    </div>
                                    {isPaid && subscription?.currentPeriodEnd && (
                                        <p className="text-sm text-gray-500">
                                            Renews {format(new Date(subscription.currentPeriodEnd), 'MMM d, yyyy')}
                                        </p>
                                    )}
                                </div>

                                <div className="flex items-center gap-3">
                                    {isPaid ? (
                                        <Button onClick={handleManageBilling} variant="outline" className="flex items-center gap-2">
                                            <ExternalLink className="w-4 h-4" />
                                            Manage Billing
                                        </Button>
                                    ) : (
                                        <Button onClick={handleUpgrade} className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white flex items-center gap-2">
                                            <ArrowUpRight className="w-4 h-4" />
                                            Upgrade to Starter
                                        </Button>
                                    )}
                                </div>

                                {!isPaid && (
                                    <div className="text-sm text-gray-500 bg-blue-50 border border-blue-100 rounded-lg p-3">
                                        <p className="font-medium text-blue-800 mb-1">Free plan limits</p>
                                        <ul className="text-blue-700 space-y-0.5">
                                            <li>• Up to 3 active forms</li>
                                            <li>• Fyll watermark on forms</li>
                                            <li>• Basic analytics only</li>
                                        </ul>
                                    </div>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Danger Zone */}
                <Card className="border-red-200">
                    <CardHeader>
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-red-100 text-red-600 rounded-full">
                                <Trash2 className="w-5 h-5" />
                            </div>
                            <div>
                                <CardTitle className="text-lg text-red-900">Danger Zone</CardTitle>
                                <CardDescription>Irreversible actions</CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-between p-4 border border-red-200 rounded-lg bg-red-50/50">
                            <div>
                                <p className="font-medium text-gray-900">Delete Account</p>
                                <p className="text-sm text-gray-600">Permanently delete your account and all associated data</p>
                            </div>
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button variant="destructive" size="sm">
                                        Delete Account
                                    </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                    <AlertDialogHeader>
                                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                            This will permanently delete your account, all your forms, analytics data, and subscription.
                                            This action cannot be undone.
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                                        <AlertDialogAction
                                            onClick={() => deleteAccountMutation.mutate()}
                                            className="bg-red-600 hover:bg-red-700"
                                        >
                                            {deleteAccountMutation.isPending ? 'Deleting...' : 'Yes, delete my account'}
                                        </AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
