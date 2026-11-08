<?php
const PSF_SCOPED_ENV_VALUE='PSF_SCOPED';
/** Invoked only over the root operator's private pipe; never expose this as an endpoint. */
function psf_guard($condition, string $code): void {
    if (!$condition) throw new RuntimeException($code);
}

function psf_native_state(\App\Models\Service $s): array {
    $variables=[];
    foreach ($s->environment_variables()->where('is_preview',false)->orderBy('key')->get() as $variable) {
        psf_guard(!isset($variables[$variable->key]),'ambiguous_service_variable');
        $variables[$variable->key]=[
            'value'=>$variable->value,'runtime'=>(bool)$variable->is_runtime,
            'buildtime'=>(bool)$variable->is_buildtime,'literal'=>(bool)$variable->is_literal,
        ];
    }
    $apps=[];
    foreach ($s->applications()->orderBy('name')->get() as $app) {
        $apps[$app->name]=['uuid'=>$app->uuid,'fqdn'=>$app->fqdn,'serviceId'=>(int)$app->service_id];
    }
    $databases=[];
    foreach ($s->databases()->orderBy('name')->get() as $database) {
        $databases[$database->name]=['uuid'=>$database->uuid,'serviceId'=>(int)$database->service_id];
    }
    return [
        'id'=>(int)$s->id,'serviceUuid'=>$s->uuid,'environmentId'=>(int)$s->environment_id,
        'serverId'=>(int)$s->server_id,'sharedNetwork'=>(bool)$s->connect_to_docker_network,
        'compose'=>parseDockerComposeYaml($s->docker_compose_raw),
        'variables'=>$variables,'apps'=>$apps,'databases'=>$databases,
    ];
}

function psf_native_digest(array $state): string {
    return hash('sha256',json_encode($state,JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR));
}

function psf_protected_digest(array $state): string {
    foreach (['api','portal','cms','website'] as $kind) {
        unset($state['compose']['services'][$kind]['image']);
        // Only inert copies of the existing service-wide interpolation names may be added.
        // Their actual encrypted variables and each app's explicit runtime values stay bound.
        foreach ($state['variables'] as $name=>$entry) {
            if (str_starts_with($name,'PSF_STAGE_')&&in_array($state['compose']['services'][$kind]['environment'][$name]??null,['',PSF_SCOPED_ENV_VALUE],true)) {
                unset($state['compose']['services'][$kind]['environment'][$name]);
            }
        }
        $key='PSF_STAGE_'.strtoupper($kind).'_SOURCE_COMMIT';
        if (isset($state['variables'][$key])) $state['variables'][$key]['value']='<source>';
    }
    return psf_native_digest($state);
}

function psf_service(): \App\Models\Service {
    $s=\App\Models\Service::whereUuid('yvfjwt6ulrbgp22zzae3z2jg')->sole();
    psf_guard((int)$s->environment_id===2&&(int)$s->server_id===0,'native_staging_identity');
    psf_guard($s->databases()->whereName('postgres')->sole()->uuid==='flijunautbjwq5gbqk4qkbex','native_staging_database');
    return $s;
}

function psf_service_rpc(array $request): array {
    $s=psf_service();$action=$request['action']??null;
    if ($action==='snapshot') {
        $stage=psf_native_state($s);
        $p=\App\Models\Service::whereUuid('ladkkcaxy1sopnxczr7fl9yv')->sole();
        psf_guard((int)$p->environment_id===1&&(int)$p->server_id===0,'native_production_inspection_identity');
        return ['stage'=>$stage,'configurationDigest'=>psf_native_digest($stage),'production'=>psf_native_state($p)];
    }
    if ($action==='operation') {
        $id=$request['activityId']??null;
        psf_guard(is_int($id)&&$id>0,'native_activity_id_required');
        $activity=\Spatie\Activitylog\Models\Activity::findOrFail($id);
        psf_guard($activity->properties->get('type_uuid')===$s->uuid&&$activity->properties->get('psf_release')==='staging','native_activity_scope');
        return ['status'=>$activity->properties->get('status')];
    }
    psf_guard($action==='deploy','native_action_forbidden');
    $kind=$request['kind']??'';$commit=$request['commit']??'';$image=$request['reference']??'';
    psf_guard(in_array($kind,['api','portal','cms','website'],true),'native_application_required');
    psf_guard(is_string($commit)&&preg_match('/^[a-f0-9]{40}$/D',$commit)===1,'native_exact_source_required');
    psf_guard($image==='psf-staging-release/'.$kind.':'.$commit,'native_image_reference_required');
    psf_guard(is_string($request['imageId']??null)&&preg_match('/^sha256:[a-f0-9]{64}$/D',$request['imageId'])===1,'native_image_id_required');
    psf_guard(is_string($request['expectedConfigurationDigest']??null)&&preg_match('/^[a-f0-9]{64}$/D',$request['expectedConfigurationDigest'])===1,'native_configuration_guard_required');
    \Illuminate\Support\Facades\DB::transaction(function () use ($s,$request,$kind,$commit,$image) {
        $locked=\App\Models\Service::whereKey($s->id)->lockForUpdate()->sole();
        $before=psf_native_state($locked);
        psf_guard(hash_equals(psf_native_digest($before),$request['expectedConfigurationDigest']),'native_configuration_changed');
        $raw=$before['compose'];$raw['services'][$kind]['image']=$image;
        // Coolify4.6 replaces empty values with the encrypted database value.
        // A fixed non-secret literal survives that parser and overrides the prefixed
        // copies from env_file, while Compose still
        // resolves its approved unprefixed runtime variables from the private .env.
        foreach ($before['variables'] as $name=>$entry) {
            if (str_starts_with($name,'PSF_STAGE_')) $raw['services'][$kind]['environment'][$name]=PSF_SCOPED_ENV_VALUE;
        }
        $locked->docker_compose_raw=json_encode($raw,JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);$locked->save();
        $variable=$locked->environment_variables()->where('is_preview',false)->where('key','PSF_STAGE_'.strtoupper($kind).'_SOURCE_COMMIT')->sole();
        $variable->value=$commit;$variable->save();
        $locked->parse();$locked->refresh();
        psf_guard(hash_equals(psf_protected_digest($before),psf_protected_digest(psf_native_state($locked))),'native_unrelated_configuration_changed');
    });
    $s->refresh();$s->saveComposeConfigs();$s->isConfigurationChanged(save:true);
    $workdir='/data/coolify/services/'.$s->uuid;
    $command='set -eu'.PHP_EOL.
        'test "$(docker image inspect --format \'{{.Id}}\' '.escapeshellarg($image).')" = '.escapeshellarg($request['imageId']).PHP_EOL.
        'docker compose --project-directory '.escapeshellarg($workdir).' -f '.escapeshellarg($workdir.'/docker-compose.yml').
        ' --project-name '.escapeshellarg($s->uuid).' up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 180 '.escapeshellarg($kind).' < /dev/null';
    $activity=remote_process([$command],$s->server,type_uuid:$s->uuid,model:$s,
        properties:['psf_release'=>'staging','psf_kind'=>$kind,'psf_source'=>$commit],timeout:600,queue:deployment_queue());
    return ['activityId'=>(int)$activity->id];
}
