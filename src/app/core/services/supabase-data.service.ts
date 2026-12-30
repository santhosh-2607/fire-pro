import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

import { ServiceRequest } from '../models/service-request.model';
import { Technician } from '../models/technician.model';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './supabase-auth.config';

interface JsonRow<T> {
  id: string;
  data: T;
}

@Injectable({ providedIn: 'root' })
export class SupabaseDataService {
  private readonly client: SupabaseClient | null;
  private readonly ready: Promise<void>;

  constructor() {
    this.client =
      SUPABASE_PUBLISHABLE_KEY &&
      SUPABASE_PUBLISHABLE_KEY !== 'PASTE_SUPABASE_PUBLISHABLE_KEY_HERE'
        ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
            auth: {
              persistSession: false,
              autoRefreshToken: false,
              detectSessionInUrl: false,
            },
          })
        : null;
    this.ready = this.restoreAdminSession();
  }

  private async restoreAdminSession(): Promise<void> {
    if (!this.client) return;
    try {
      const stored = sessionStorage.getItem('flamefix.admin.session');
      if (!stored) return;
      const session = JSON.parse(stored) as {
        access_token?: string;
        refresh_token?: string;
      };
      if (session.access_token && session.refresh_token) {
        await this.setAdminSession(session.access_token, session.refresh_token);
      }
    } catch {
      // The app can still use localStorage-backed demo data.
    }
  }

  async setAdminSession(accessToken: string, refreshToken: string): Promise<void> {
    await this.setUserSession(accessToken, refreshToken);
  }

  async setUserSession(accessToken: string, refreshToken: string): Promise<void> {
    if (!this.client) return;
    const { error } = await this.client.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw error;
  }

  async clearAdminSession(): Promise<void> {
    await this.client?.auth.signOut();
  }

  async loadRequests(): Promise<ServiceRequest[]> {
    if (!this.client) return [];
    await this.ready;
    const { data, error } = await this.client
      .from('service_requests')
      .select('id,data')
      .order('updated_at', { ascending: false });
    if (error) throw error;
    return ((data ?? []) as JsonRow<ServiceRequest>[]).map((row) => row.data);
  }

  async saveRequest(request: ServiceRequest): Promise<void> {
    if (!this.client) return;
    await this.ready;
    const { error } = await this.client.from('service_requests').upsert(
      {
        id: request.id,
        data: request,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    );
    if (error) throw error;
  }

  async insertRequest(request: ServiceRequest): Promise<void> {
    if (!this.client) {
      throw new Error('Supabase is not configured, so this booking cannot be saved.');
    }
    await this.ready;
    const { error } = await this.client.from('service_requests').insert({
      id: request.id,
      data: request,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
  }

  async updateAssignedRequestStatus(
    requestId: string,
    status: 'in_progress' | 'completed',
  ): Promise<ServiceRequest> {
    if (!this.client) throw new Error('Supabase is not configured.');
    const { data, error } = await this.client.rpc('update_assigned_request_status', {
      request_id: requestId,
      next_status: status,
    });
    if (error) throw error;
    if (!data || typeof data !== 'object') {
      throw new Error('Supabase returned an invalid updated request.');
    }
    return data as ServiceRequest;
  }

  async deleteRequest(id: string): Promise<void> {
    if (!this.client) return;
    const { error } = await this.client.from('service_requests').delete().eq('id', id);
    if (error) throw error;
  }

  async clearRequests(): Promise<void> {
    if (!this.client) return;
    await this.ready;
    const requests = await this.loadRequests();
    await Promise.all(requests.map((request) => this.deleteRequest(request.id)));
  }

  async loadTechnicians(): Promise<Technician[]> {
    if (!this.client) return [];
    await this.ready;
    const { data, error } = await this.client
      .from('technicians')
      .select('id,data')
      .order('updated_at', { ascending: false });
    if (error) throw error;
    return ((data ?? []) as JsonRow<Technician>[]).map((row) => row.data);
  }

  async saveTechnician(technician: Technician): Promise<void> {
    if (!this.client) return;
    const { error } = await this.client.from('technicians').upsert(
      {
        id: technician.id,
        data: technician,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    );
    if (error) throw error;
  }

  async insertTechnician(technician: Technician): Promise<void> {
    if (!this.client) {
      throw new Error('Supabase is not configured, so this technician cannot be saved.');
    }
    await this.ready;
    const { error } = await this.client.from('technicians').insert({
      id: technician.id,
      data: technician,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
  }

  async clearTechnicians(): Promise<void> {
    if (!this.client) return;
    await this.ready;
    const technicians = await this.loadTechnicians();
    await Promise.all(
      technicians.map((technician) =>
        this.client!.from('technicians').delete().eq('id', technician.id),
      ),
    ).then((results) => {
      const error = results.find((result) => result.error)?.error;
      if (error) throw error;
    });
  }
}
