/** Fixed column expression shared with the migration index; never includes unfiltered metadata or browser headers. */
export const AUDIT_SEARCH_EXPRESSION="coalesce(actor_name,'') || ' ' || coalesce(actor_email,'') || ' ' || action || ' ' || coalesce(target_label,'') || ' ' || coalesce(target_type,'') || ' ' || coalesce(target_id,'') || ' ' || coalesce(url,'') || ' ' || coalesce(ip,'')";
