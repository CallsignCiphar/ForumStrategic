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
    $prefix=$state['serviceUuid']==='yvfjwt6ulrbgp22zzae3z2jg'?'PSF_STAGE_':'PSF_PROD_';
    foreach (['api','portal','cms','website'] as $kind) {
        unset($state['compose']['services'][$kind]['image']);
        // Only inert copies of the existing service-wide interpolation names may be added.
        // Their actual encrypted variables and each app's explicit runtime values stay bound.
        foreach ($state['variables'] as $name=>$entry) {
            if (str_starts_with($name,$prefix)&&in_array($state['compose']['services'][$kind]['environment'][$name]??null,['',PSF_SCOPED_ENV_VALUE],true)) {
                unset($state['compose']['services'][$kind]['environment'][$name]);
            }
        }
        $key=$prefix.strtoupper($kind).'_SOURCE_COMMIT';
        if (isset($state['variables'][$key])) $state['variables'][$key]['value']='<source>';
    }
    return psf_native_digest($state);
}

function psf_service(string $environment): \App\Models\Service {
    psf_guard(in_array($environment,['staging','production'],true),'native_environment_required');
    $stage=$environment==='staging';
    $s=\App\Models\Service::whereUuid($stage?'yvfjwt6ulrbgp22zzae3z2jg':'ladkkcaxy1sopnxczr7fl9yv')->sole();
    psf_guard((int)$s->environment_id===($stage?2:1)&&(int)$s->server_id===0,'native_environment_identity');
    psf_guard($s->databases()->whereName('postgres')->sole()->uuid===($stage?'flijunautbjwq5gbqk4qkbex':'yunrb0owxoshbpf6ylh82smg'),'native_environment_database');
    return $s;
}

/** A controller may die after enqueue; work remains owned by Coolify. */
function psf_active_work(\App\Models\Service $s): array {
    $rows=\Spatie\Activitylog\Models\Activity::query()
        ->where('properties->type_uuid',$s->uuid)
        ->whereNotNull('properties->psf_release')
        ->where(function ($q) { $q->whereNotIn('properties->status',['finished','error'])->orWhereNull('properties->status'); })
        ->orderBy('id')->limit(32)->get();
    return $rows->map(fn ($a)=>['activityId'=>(int)$a->id,'kind'=>$a->properties->get('psf_kind'),'status'=>$a->properties->get('status')])->all();
}

function psf_service_rpc(array $request): array {
    $environment=$request['environment']??'';$s=psf_service($environment);$action=$request['action']??null;
    $prefix=$environment==='staging'?'PSF_STAGE_':'PSF_PROD_';
    if ($action==='active') return ['activities'=>psf_active_work($s)];
    if ($action==='snapshot') {
        $stage=psf_native_state(psf_service('staging'));$production=psf_native_state(psf_service('production'));
        $target=$environment==='staging'?$stage:$production;
        return ['stage'=>$stage,'production'=>$production,'configurationDigest'=>psf_native_digest($target),'protectedConfigurationDigest'=>psf_protected_digest($target)];
    }
    if ($action==='operation') {
        $id=$request['activityId']??null;
        psf_guard(is_int($id)&&$id>0,'native_activity_id_required');
        $activity=\Spatie\Activitylog\Models\Activity::findOrFail($id);
        psf_guard($activity->properties->get('type_uuid')===$s->uuid&&$activity->properties->get('psf_release')===$environment,'native_activity_scope');
        return ['status'=>$activity->properties->get('status')];
    }
    psf_guard($action==='deploy','native_action_forbidden');
    psf_guard(count(psf_active_work($s))===0,'native_work_still_active');
    $kind=$request['kind']??'';$commit=$request['commit']??'';$image=$request['reference']??'';
    psf_guard(in_array($kind,['api','portal','cms','website'],true),'native_application_required');
    psf_guard(is_string($commit)&&preg_match('/^[a-f0-9]{40}$/D',$commit)===1,'native_exact_source_required');
    psf_guard(is_string($request['imageId']??null)&&preg_match('/^sha256:[a-f0-9]{64}$/D',$request['imageId'])===1,'native_image_id_required');
    $recovery=$request['recovery']??false;psf_guard(is_bool($recovery),'native_recovery_mode_required');
    psf_guard($recovery?$image===$request['imageId']:$image==='psf-'.$environment.'-release/'.$kind.':'.$commit,'native_image_reference_required');
    psf_guard(is_string($request['expectedConfigurationDigest']??null)&&preg_match('/^[a-f0-9]{64}$/D',$request['expectedConfigurationDigest'])===1,'native_configuration_guard_required');
    \Illuminate\Support\Facades\DB::transaction(function () use ($s,$request,$kind,$commit,$image,$prefix) {
        $locked=\App\Models\Service::whereKey($s->id)->lockForUpdate()->sole();
        $before=psf_native_state($locked);
        psf_guard(hash_equals(psf_native_digest($before),$request['expectedConfigurationDigest']),'native_configuration_changed');
        $raw=$before['compose'];$raw['services'][$kind]['image']=$image;
        // Coolify4.6 replaces empty values with the encrypted database value.
        // A fixed non-secret literal survives that parser and overrides the prefixed
        // copies from env_file, while Compose still
        // resolves its approved unprefixed runtime variables from the private .env.
        foreach ($before['variables'] as $name=>$entry) {
            if (str_starts_with($name,$prefix)) $raw['services'][$kind]['environment'][$name]=PSF_SCOPED_ENV_VALUE;
        }
        $locked->docker_compose_raw=json_encode($raw,JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);$locked->save();
        $variable=$locked->environment_variables()->where('is_preview',false)->where('key',$prefix.strtoupper($kind).'_SOURCE_COMMIT')->sole();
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
        properties:['psf_release'=>$environment,'psf_kind'=>$kind,'psf_source'=>$commit,'psf_recovery'=>$recovery],timeout:600,queue:deployment_queue());
    return ['activityId'=>(int)$activity->id];
}
