'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  Zap,
  TrendingUp,
  Clock,
  Shield,
  Star,
  CreditCard,
  User,
} from 'lucide-react';
import { useCreditStore } from '@/stores/creditStore';

export function UpgradePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const { creditStatus } = useCreditStore();

  const handleUpgrade = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/subscription/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          returnUrl: window.location.origin + '/billing?upgraded=true',
        }),
      });

      if (response.ok) {
        const { checkoutUrl } = await response.json();
        window.location.href = checkoutUrl;
      } else {
        console.error('Failed to create checkout session');
        alert('Failed to start checkout. Please try again.');
      }
    } catch (error) {
      console.error('Upgrade error:', error);
      alert('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const features = [
    {
      icon: Zap,
      title: '100 AI Operations Daily',
      description: '10x more than the free plan - never hit limits again',
    },
    {
      icon: TrendingUp,
      title: 'Priority Processing',
      description: 'Your requests are processed first for faster responses',
    },
    {
      icon: Clock,
      title: 'Unlimited History',
      description: 'Access all your conversations and tasks forever',
    },
    {
      icon: Shield,
      title: 'Premium Support',
      description: 'Get help when you need it with priority support',
    },
  ];

  const workflowBenefits = [
    {
      title: 'Save 30+ Minutes Daily',
      description: 'Natural language processing means no more clicking through menus or forms',
      icon: Clock,
    },
    {
      title: 'Never Forget Tasks',
      description: 'AI understands context and helps you capture everything in the moment',
      icon: Shield,
    },
    {
      title: 'Work Your Way',
      description: 'No rigid structure - organize tasks however makes sense to you',
      icon: Zap,
    },
    {
      title: 'Focus on What Matters',
      description: 'Spend less time managing tasks and more time completing them',
      icon: TrendingUp,
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Back</span>
            </button>
            <div className="text-sm text-gray-500 dark:text-gray-400">
              Currently: {creditStatus?.subscription_tier === 'pro' ? 'Pro' : 'Free'} Plan
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 dark:text-gray-100 mb-6">
            Upgrade to Doux Pro
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-400 mb-8 max-w-2xl mx-auto">
            Unlock the full power of AI task management with 10x more operations and premium
            features
          </p>

          {/* Pricing Card */}
          <div className="max-w-md mx-auto bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 border-2 border-blue-500">
            <div className="text-sm font-medium text-blue-600 dark:text-blue-400 mb-4">
              MOST POPULAR
            </div>
            <div className="mb-8">
              <div className="flex items-baseline justify-center gap-2">
                <span className="text-5xl font-bold text-gray-900 dark:text-gray-100">$10</span>
                <span className="text-gray-500 dark:text-gray-400">/month</span>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                Billed monthly. Cancel anytime.
              </p>
            </div>

            <ul className="space-y-4 mb-8">
              {features.map((feature, index) => (
                <li key={index} className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-700 dark:text-gray-300 text-left">
                    {feature.title}
                  </span>
                </li>
              ))}
            </ul>

            <button
              onClick={handleUpgrade}
              disabled={loading || creditStatus?.subscription_tier === 'pro'}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-6 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                'Loading...'
              ) : creditStatus?.subscription_tier === 'pro' ? (
                'Already Pro'
              ) : (
                <>
                  <CreditCard className="w-5 h-5" />
                  Upgrade Now
                </>
              )}
            </button>

            <p className="text-xs text-gray-500 dark:text-gray-400 mt-4">
              Secure payment via LemonSqueezy
            </p>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 bg-white dark:bg-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center text-gray-900 dark:text-gray-100 mb-12">
            Everything in Pro
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <div key={index} className="text-center">
                <div className="mx-auto w-12 h-12 bg-blue-100 dark:bg-blue-900/20 rounded-lg flex items-center justify-center mb-4">
                  <feature.icon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                  {feature.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-400">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Upgrade Your Workflow */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center text-gray-900 dark:text-gray-100 mb-12">
            Upgrade Your Workflow
          </h2>
          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {workflowBenefits.map((benefit, index) => (
              <div key={index} className="flex gap-4">
                <div className="flex-shrink-0">
                  <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/20 rounded-lg flex items-center justify-center">
                    <benefit.icon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                    {benefit.title}
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400">{benefit.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* From the Creator */}
      <section className="py-16 bg-white dark:bg-gray-800">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center text-gray-900 dark:text-gray-100 mb-8">
            From the Creator
          </h2>
          <div className="bg-gray-50 dark:bg-gray-900 rounded-2xl p-8 shadow-lg">
            <div className="flex items-start gap-4 mb-6">
              <div className="w-12 h-12 bg-indigo-100 dark:bg-indigo-900/20 rounded-full flex items-center justify-center flex-shrink-0">
                <User className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">Hey there!</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">Creator of Doux</p>
              </div>
            </div>
            <div className="space-y-4 text-gray-700 dark:text-gray-300">
              <p>
                I built Doux because I was tired of spending more time managing my tasks than
                actually doing them. Every other tool felt like work to use.
              </p>
              <p>
                With Doux Pro, you&apos;re not just getting more AI operations - you&apos;re getting
                the peace of mind that comes from never hitting limits when you&apos;re in the flow.
              </p>
              <p>
                The free tier is perfect for trying things out, but Pro users tell me they
                can&apos;t imagine going back. It&apos;s the difference between a tool that
                occasionally helps and one that&apos;s always there when you need it.
              </p>
              <p className="font-medium text-gray-900 dark:text-gray-100">
                Try it for a month. If it doesn&apos;t transform how you work, I&apos;ll personally
                help you cancel.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 bg-white dark:bg-gray-800">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center text-gray-900 dark:text-gray-100 mb-12">
            Frequently Asked Questions
          </h2>
          <div className="space-y-8">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                Can I cancel anytime?
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Yes! You can cancel your subscription at any time. You&apos;ll continue to have
                access to Pro features until the end of your billing period.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                What payment methods do you accept?
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                We accept all major credit cards, debit cards, and digital wallets through our
                secure payment processor, LemonSqueezy.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                What happens to my data if I cancel?
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Your data remains accessible even after cancellation. You can always re-subscribe to
                regain Pro features.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-4">
            Ready to unlock your productivity?
          </h2>
          <p className="text-xl text-gray-600 dark:text-gray-400 mb-8">
            Join thousands of professionals using Doux Pro every day
          </p>
          <button
            onClick={handleUpgrade}
            disabled={loading || creditStatus?.subscription_tier === 'pro'}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-8 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-lg"
          >
            {loading ? 'Loading...' : 'Get Doux Pro Now'}
          </button>
        </div>
      </section>
    </div>
  );
}
